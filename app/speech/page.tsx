import { redirect } from "next/navigation";

/**
 * /speech → /speech/sync por defecto.
 * Cada variante (sync/async/clone/design) tiene su propia URL.
 */
export default function SpeechIndex() {
  redirect("/speech/sync");
}