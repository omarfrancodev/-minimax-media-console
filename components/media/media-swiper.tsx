"use client";

import * as React from "react";
import { Swiper, SwiperSlide } from "swiper/react";
import { Navigation, Pagination, A11y, Keyboard } from "swiper/modules";
import type { Swiper as SwiperInstance } from "swiper";

import "swiper/css";
import "swiper/css/navigation";
import "swiper/css/pagination";

/**
 * Wrapper central de Swiper para carruseles multimedia.
 *
 * Regla del proyecto: este es el ÚNICO punto de la app que importa Swiper.
 * Cualquier nueva galería o carrusel debe componer este componente.
 *
 * Si necesitas una variante distinta (sin navegación, autoplay, etc.) añade
 * la prop aquí en lugar de crear otro wrapper paralelo.
 */

export interface MediaSwiperSlide {
  id: string;
  /** Nodo a renderizar dentro del slide. */
  content: React.ReactNode;
}

export interface MediaSwiperProps {
  slides: ReadonlyArray<MediaSwiperSlide>;
  /** Permitir loop infinito. Default false. */
  loop?: boolean;
  /** Mostrar paginación inferior. Default true. */
  pagination?: boolean;
  /** Mostrar flechas de navegación. Default true. */
  navigation?: boolean;
  /** Habilitar navegación con teclado. Default true. */
  keyboard?: boolean;
  /** ARIA label para el carrusel. */
  ariaLabel?: string;
  /** Slide inicial (0-based). Default 0. */
  initialSlide?: number;
  /** Callback cuando cambia el slide activo. */
  onSlideChange?: (index: number) => void;
}

export function MediaSwiper({
  slides,
  loop = false,
  pagination = true,
  navigation = true,
  keyboard = true,
  ariaLabel = "Galería multimedia",
  initialSlide = 0,
  onSlideChange,
}: Readonly<MediaSwiperProps>) {
  const swiperRef = React.useRef<SwiperInstance | null>(null);

  if (slides.length === 0) {
    return (
      <div className="rounded-md border border-border p-4 text-sm text-muted-foreground">
        Sin elementos para mostrar.
      </div>
    );
  }

  return (
    <section className="relative w-full" aria-roledescription="carrusel" aria-label={ariaLabel}>
      <Swiper
        modules={[Navigation, Pagination, A11y, Keyboard].filter(Boolean)}
        loop={loop}
        navigation={navigation}
        pagination={pagination ? { clickable: true } : false}
        keyboard={keyboard}
        initialSlide={initialSlide}
        onSwiper={(swiper) => {
          swiperRef.current = swiper;
        }}
        onSlideChange={(swiper) => onSlideChange?.(swiper.activeIndex)}
        className="!pb-10"
      >
        {slides.map((slide) => (
          <SwiperSlide key={slide.id}>{slide.content}</SwiperSlide>
        ))}
      </Swiper>
    </section>
  );
}
