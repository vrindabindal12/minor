import { Button, Head, Body, Tailwind, pixelBasedPreset, Container, Text } from "@react-email/components";

export default function WelcomeEmail({ name = "Ayush" }: { name: string }) {
  return (
    <Tailwind
      config={{
        presets: [pixelBasedPreset],
        theme: {
          extend: {
            colors: {
              brand: "#007291",
            },
          },
        },
      }}
    >
      <Head />
      <Body>
        <Container className="mx-auto py-5 pb-12">
          <Text className="text-center font-sans font-bold text-4xl tracking-tighter py-5">
            Welcome to MindHaven
          </Text>
          <Text className="font-sans text-xl tracking-tight">
            Hi {name},
          </Text>
          <Text className="font-sans text-xl tracking-tight">
            Welcome to MindHaven — connect with compassionate therapists and mental wellbeing guides in minutes.
          </Text>
          <Text className="font-sans text-xl tracking-tight">
            A calm, safe space whenever you need someone to talk to.
          </Text>
          <Button
            href="https://mindhaven.app"
            className="bg-black tracking-tight text-white px-4 py-2 rounded font-sans"
          >
            Enter Sanctuary
          </Button>
          <Text className="font-sans mt-10 text-xl tracking-tight">
            Warmly, <br />
            Team MindHaven
          </Text>
        </Container>
      </Body>
    </Tailwind>
  );
}
