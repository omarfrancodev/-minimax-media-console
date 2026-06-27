import { redirect } from "next/navigation";

/**
 * /video → /video/t2v por defecto.
 *
 * El plan define la capability (Plus no tiene video, Max/Ultra sí). La probe
 * queda como una acción contextual dentro de las páginas t2v/i2v: aparece
 * solo si la última CapabilityCheck no es `available` y el plan lo permite.
 */
export default function VideoIndex() {
  redirect("/video/t2v");
}