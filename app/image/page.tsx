import { redirect } from "next/navigation";

/**
 * /image → /image/t2i por defecto.
 *
 * Las dos sub-vistas (T2I e I2I) tienen sus propias URLs para que el usuario
 * siempre sepa qué capability está usando.
 */
export default function ImageIndex() {
  redirect("/image/t2i");
}