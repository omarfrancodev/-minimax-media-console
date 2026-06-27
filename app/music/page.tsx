import { redirect } from "next/navigation";

/** /music → /music/generate */
export default function MusicIndex() {
  redirect("/music/generate");
}