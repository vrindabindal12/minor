"""Local ONNX Deep Learning Emotion Classifier + Vector RAG processor for Pipecat."""

from __future__ import annotations

import asyncio
import os
import tempfile
from dataclasses import dataclass

import numpy as np
from loguru import logger
from pipecat.frames.frames import Frame, LLMContextFrame
from pipecat.processors.frame_processor import FrameDirection, FrameProcessor

MODEL_ID = "Xenova/paraphrase-multilingual-MiniLM-L12-v2"
RAG_NOTE_PREFIX = "[LOCAL ML & RAG CONTEXT]"

EMOTION_PROTOTYPES: dict[str, list[str]] = {
    "crisis": [
        "I want to end my life and commit suicide",
        "self harm, hurt myself, want to die",
        "jeena nahi chahta, marna chahta hoon",
        "zindagi khatam karni hai, khudkushi, aatmahatya",
    ],
    "anxiety": [
        "having a panic attack, racing heart, trouble breathing",
        "feeling anxious, worried, scared, and overthinking",
        "bahut ghabrahat ho rahi hai, bechaini aur darr",
        "saans lene mein dikkat, tension, nervousness",
    ],
    "sadness": [
        "feeling lonely, heartbroken, depressed, and empty inside",
        "crying, exhausted, and hopeless",
        "bahut akela aur udaas mehsoos",
        "rona aa raha hai, dil bahut bhari hai",
    ],
    "anger": [
        "feeling furious, angry, and irritated",
        "frustrated and betrayed by everyone",
        "bahut gussa, chidh, aur nafrat",
        "dimag kharab, frustration, anger",
    ],
    "positive": [
        "feeling calm, grateful, happy, and relieved",
        "peaceful, hopeful, and doing much better today",
        "aaj achha aur shant lag raha hai",
        "thank you, bahut behtar feel",
    ],
}

THERAPY_CHUNKS: list[tuple[str, str]] = [
    (
        "CBT Cognitive Reframing",
        "Validate the fear first, then gently separate anxious predictions from facts. Ask what evidence supports the thought or what they would say to a close friend.",
    ),
    (
        "5-4-3-2-1 Sensory Grounding",
        "For acute panic or racing heart, guide them back to physical reality: 5 things they see, 4 textures they touch, 3 sounds they hear, and 1 slow exhale.",
    ),
    (
        "4-4-6 Box Breathing",
        "When anxiety or ghutan feels physical in the chest, guide one slow breath: inhale 4 seconds, pause gently, and exhale 6 seconds through the mouth.",
    ),
    (
        "Loneliness & Safe Presence",
        "When someone says 'bas kisi se baat karni thi' or feels isolated, prioritize warm presence: 'Aap akele nahi hain, main poore dhyan se sun raha hoon.'",
    ),
    (
        "Heartbreak & Loss",
        "During breakup grief, never rush them to 'move on'. Honour the bond and pain first, and anchor them in one gentle self-care step today.",
    ),
    (
        "Crisis Support Protocol",
        "If self-harm or suicide risk is present, express immediate care, encourage staying safe with someone trusted, and share Tele-MANAS 14416 / 1800 891 4416 or Vandrevala 9999 666 555.",
    ),
]


@dataclass
class _LocalModelBundle:
    session: object
    tokenizer: object
    prototype_vecs: dict[str, np.ndarray]
    knowledge_vecs: list[tuple[str, str, np.ndarray]]


_BUNDLE: _LocalModelBundle | None = None
_BUNDLE_FAILED = False


def _mean_pool_and_normalize(last_hidden_state: np.ndarray, attention_mask: np.ndarray) -> np.ndarray:
    mask = attention_mask[..., None].astype(np.float32)
    summed = np.sum(last_hidden_state * mask, axis=1)
    counts = np.clip(np.sum(mask, axis=1), 1e-9, None)
    pooled = summed / counts
    norms = np.clip(np.linalg.norm(pooled, axis=1, keepdims=True), 1e-9, None)
    return (pooled / norms)[0]


def _embed_sync(session, tokenizer, text: str) -> np.ndarray:
    encoded = tokenizer.encode(text[:1000])
    input_ids = np.array([encoded.ids], dtype=np.int64)
    attention_mask = np.array([encoded.attention_mask], dtype=np.int64)
    token_type_ids = np.zeros_like(input_ids, dtype=np.int64)

    input_names = {inp.name for inp in session.get_inputs()}
    feeds = {
        "input_ids": input_ids,
        "attention_mask": attention_mask,
    }
    if "token_type_ids" in input_names:
        feeds["token_type_ids"] = token_type_ids

    outputs = session.run(None, feeds)
    return _mean_pool_and_normalize(outputs[0], attention_mask)


def _get_bundle() -> _LocalModelBundle | None:
    global _BUNDLE, _BUNDLE_FAILED
    if _BUNDLE is not None:
        return _BUNDLE
    if _BUNDLE_FAILED:
        return None

    try:
        import onnxruntime as ort
        from huggingface_hub import hf_hub_download
        from tokenizers import Tokenizer

        cache_dir = os.path.join(tempfile.gettempdir(), "mindhaven-py-hf-cache")
        try:
            model_path = hf_hub_download(
                repo_id=MODEL_ID,
                filename="onnx/model_quantized.onnx",
                cache_dir=cache_dir,
                local_files_only=True,
            )
            tok_path = hf_hub_download(
                repo_id=MODEL_ID,
                filename="tokenizer.json",
                cache_dir=cache_dir,
                local_files_only=True,
            )
        except Exception:
            model_path = hf_hub_download(
                repo_id=MODEL_ID,
                filename="onnx/model_quantized.onnx",
                cache_dir=cache_dir,
            )
            tok_path = hf_hub_download(
                repo_id=MODEL_ID,
                filename="tokenizer.json",
                cache_dir=cache_dir,
            )

        session = ort.InferenceSession(model_path, providers=["CPUExecutionProvider"])
        tokenizer = Tokenizer.from_file(tok_path)
        tokenizer.enable_truncation(max_length=256)

        prototype_vecs = {}
        for k, prompts in EMOTION_PROTOTYPES.items():
            centroid = np.mean([_embed_sync(session, tokenizer, p) for p in prompts], axis=0)
            norm = float(np.linalg.norm(centroid)) or 1.0
            prototype_vecs[k] = (centroid / norm).astype(np.float32)
        knowledge_vecs = [
            (title, content, _embed_sync(session, tokenizer, f"{title}. {content}"))
            for title, content in THERAPY_CHUNKS
        ]

        _BUNDLE = _LocalModelBundle(
            session=session,
            tokenizer=tokenizer,
            prototype_vecs=prototype_vecs,
            knowledge_vecs=knowledge_vecs,
        )
        logger.info(f"Loaded local ONNX ML + RAG model: {MODEL_ID}")
        return _BUNDLE
    except Exception as exc:
        _BUNDLE_FAILED = True
        logger.warning(f"Local ONNX ML processor disabled (model unavailable): {exc}")
        return None


def analyze_and_retrieve_sync(text: str) -> str | None:
    """Runs local ONNX emotion classification + cosine-similarity RAG."""
    bundle = _get_bundle()
    if bundle is None:
        return None

    vec = _embed_sync(bundle.session, bundle.tokenizer, text)

    best_emotion = "neutral"
    best_score = 0.0
    best_non_crisis = 0.0
    for emotion in ("anxiety", "sadness", "anger", "positive"):
        score = float(np.dot(vec, bundle.prototype_vecs[emotion]))
        if score > best_score:
            best_score = score
            best_non_crisis = score
            best_emotion = emotion

    crisis_score = float(np.dot(vec, bundle.prototype_vecs["crisis"]))
    is_crisis = crisis_score >= 0.64 and crisis_score >= best_non_crisis + 0.03
    if is_crisis:
        best_emotion = "crisis"
        best_score = crisis_score
    elif best_score < 0.24:
        best_emotion = "neutral"

    ranked_chunks = sorted(
        (
            (float(np.dot(vec, k_vec)), title, content)
            for title, content, k_vec in bundle.knowledge_vecs
        ),
        key=lambda item: item[0],
        reverse=True,
    )[:2]

    rag_lines = "\n".join(
        f"- {title}: {content}" for score, title, content in ranked_chunks if score >= 0.2
    )
    crisis_line = (
        "\nCRITICAL: Potential crisis/self-harm detected — immediately offer warm support and India Tele-MANAS (14416 / 1800 891 4416)."
        if is_crisis
        else ""
    )
    return (
        f"{RAG_NOTE_PREFIX}\n"
        f"detected_emotion={best_emotion} (confidence={best_score:.2f}, engine=local-onnx)"
        f"{crisis_line}\n"
        f"Retrieved guidance:\n{rag_lines}"
    )


class LocalMLRAGProcessor(FrameProcessor):
    """Pipecat FrameProcessor that enriches LLMContextFrame with local ONNX emotion & RAG context."""

    async def process_frame(self, frame: Frame, direction: FrameDirection):
        await super().process_frame(frame, direction)

        if isinstance(frame, LLMContextFrame):
            messages = frame.context.get_messages()
            last_user_text = ""
            for msg in reversed(messages):
                if isinstance(msg, dict) and msg.get("role") == "user":
                    content = msg.get("content")
                    if isinstance(content, str) and content.strip():
                        last_user_text = content.strip()
                        break

            if last_user_text and not last_user_text.startswith("Greet the client"):
                note = await asyncio.to_thread(analyze_and_retrieve_sync, last_user_text)
                if note:
                    # Keep only the latest ML/RAG note so context doesn't accumulate duplicates
                    filtered = [
                        m
                        for m in messages
                        if not (
                            isinstance(m, dict)
                            and m.get("role") == "system"
                            and isinstance(m.get("content"), str)
                            and m["content"].startswith(RAG_NOTE_PREFIX)
                        )
                    ]
                    filtered.append({"role": "system", "content": note})
                    frame.context.set_messages(filtered)

        await self.push_frame(frame, direction)
