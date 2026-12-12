"use client";

import { useRef } from "react";
import Image from "next/image";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useTranslations } from "next-intl";

const photos = [
  { file: "on-road", caption: "alpineRoad", position: "object-[50%_58%]" },
  { file: "infront-of-Grand-Hotel", caption: "grandHotel", position: "object-[50%_53%]" },
  { file: "Driver-seat", caption: "cockpit" },
  { file: "seat-1", caption: "passengerSeats", position: "object-[50%_58%]" },
  { file: "Victoria-park", caption: "victoria" },
  { file: "open-car", caption: "mountainStop" },
  { file: "infront-of-bycyles", caption: "bikes" },
  { file: "lake-side", caption: "lakeside", position: "scale-[1.8]" },
  { file: "seat-2", caption: "cabin" },
  { file: "front-of-hotel", caption: "hotelPickup", position: "scale-[1.35]" },
  { file: "mountains-park", caption: "mountainParking", position: "object-[50%_70%]" },
  { file: "hotels", caption: "city", position: "object-[50%_60%]" },
  { file: "in-parking", caption: "valley", position: "object-[50%_64%]" },
  { file: "cloudy-weather", caption: "clouds", position: "object-[50%_64%]" },
  { file: "raod-plus-mountains", caption: "mountainRoad", position: "object-[50%_59%]" },
  { file: "in-rain", caption: "rain" },
  { file: "evening-time", caption: "evening", position: "object-[50%_60%]" },
] as const;

const arrowClass = "grid size-10 place-items-center rounded-full border border-hairline bg-graphite text-[#DFBA73] transition-colors hover:border-[#DFBA73]/60 hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-[#DFBA73]";

export function FleetGallery() {
  const t = useTranslations("fleetGallery");
  const trackRef = useRef<HTMLUListElement>(null);

  function scrollGallery(direction: number) {
    const track = trackRef.current;
    if (!track) return;

    const firstCard = track.children[0].getBoundingClientRect();
    const secondCard = track.children[1].getBoundingClientRect();
    const cardStep = secondCard.left - firstCard.left;

    track.scrollBy({
      left: direction * cardStep,
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "instant"
        : "smooth",
    });
  }

  return (
    <section aria-labelledby="fleet-gallery-title" className="min-w-0">
      <div className="mb-5 flex items-end justify-between gap-4 sm:mb-6">
        <div>
          <h2 id="fleet-gallery-title" className="text-xl font-extrabold tracking-tight text-white sm:text-3xl">
            {t("title")}
          </h2>
          <p className="mt-1.5 text-sm text-silver-muted sm:text-base">{t("subtitle")}</p>
        </div>
        <div className="flex shrink-0 gap-2">
          <button type="button" onClick={() => scrollGallery(-1)} aria-label={t("previous")} aria-controls="fleet-gallery-photos" className={arrowClass}>
            <ChevronLeft aria-hidden="true" className="size-5 rtl:rotate-180" />
          </button>
          <button type="button" onClick={() => scrollGallery(1)} aria-label={t("next")} aria-controls="fleet-gallery-photos" className={arrowClass}>
            <ChevronRight aria-hidden="true" className="size-5 rtl:rotate-180" />
          </button>
        </div>
      </div>
      <ul
        id="fleet-gallery-photos"
        ref={trackRef}
        tabIndex={0}
        aria-labelledby="fleet-gallery-title"
        className="flex snap-x snap-mandatory gap-3 overflow-x-auto overscroll-x-contain rounded-2xl pb-3 focus-visible:outline-2 focus-visible:outline-[#DFBA73] sm:gap-4"
      >
        {photos.map((photo) => (
          <li key={photo.file} className="w-[82%] shrink-0 snap-start last:snap-end sm:w-[44%] lg:w-[31.5%]">
            <figure className="relative isolate aspect-[4/3] overflow-hidden rounded-2xl border border-hairline/80 bg-graphite">
              <Image
                src={`/images/Cars/${photo.file}.jpeg`}
                alt=""
                fill
                sizes="(max-width: 639px) 82vw, (max-width: 1023px) 44vw, (max-width: 1279px) 32vw, 380px"
                className={`object-cover ${"position" in photo ? photo.position : ""}`}
              />
              <figcaption className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black via-black/70 to-transparent px-4 pb-4 pt-10 text-sm font-semibold text-white sm:px-5">
                {t(photo.caption)}
              </figcaption>
            </figure>
          </li>
        ))}
      </ul>
    </section>
  );
}
