import Desk from '@/components/os/Desk';

// The chat assistant needs a server-side key. The key never reaches the browser: this only tells the console
// whether plain questions can be answered.
const chatEnabled = Boolean(process.env.GEMINI_API_KEY);

export default function page() {
  return <Desk chatEnabled={chatEnabled} />;
}
