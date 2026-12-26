
"use client";

import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import {
  ArrowLeft, ArrowUp, Check, ChevronRight, Leaf, Menu, MessageSquare,
  Minus, Package, Plus, Salad, ShoppingBag, Sparkles, Store,
  UtensilsCrossed, X, AlertTriangle,
} from "lucide-react";

/* -------------------------------------------------------------------------- */
/* Dataset configuration                                                      */
/* -------------------------------------------------------------------------- */

// IMPORTANT: Verify these against restaurants.json before the final demo.
// Keep the exact spelling and capitalization used in your dataset.
const CITIES = [
  "Bengaluru",
  "Chennai",
  "Delhi",
  "Hyderabad",
  "Mumbai",
  "Pune",
];

const ALLERGENS = [
  "Peanut",
  "Tree nut",
  "Dairy",
  "Gluten",
  "Soy",
  "Egg",
  "Sesame",
  "Shellfish",
];

const CUISINES = [
  "No preference",
  "North Indian",
  "South Indian",
  "Chinese",
  "Italian",
  "Street food",
  "Fast food",
  "Healthy food",
];

const SPICE_LEVELS = ["No preference", "Mild", "Medium", "Spicy"];

const BUDGETS = ["200", "300", "500", "1000", "2000"];

/* -------------------------------------------------------------------------- */
/* Types                                                                      */
/* -------------------------------------------------------------------------- */

type Diet = "any" | "veg" | "egg" | "non-veg";

type Prefs = {
  city: string;
  diet: Diet;
  jain: boolean;
  vegan: boolean;
  allergens: string[];
  budget: string;
  cuisine: string;
  spice: string;
};

type Restaurant = {
  id: string;
  name: string;
  cuisine?: string;
  rating?: number;
  eta?: string;
  priceRange?: string;
  isOpen?: boolean;
  imageUrl?: string;
};

type Dish = {
  id: string;
  restaurantId: string;
  name: string;
  description?: string;
  price: number;
  diet?: "veg" | "egg" | "non-veg";
  jain?: boolean;
  allergens?: string[];
  spice?: number;
  imageUrl?: string;
};

type CartLine = Dish & { qty: number };

type Block =
  | { type: "restaurants"; items: Restaurant[] }
  | { type: "menu"; items: Dish[] }
  | { type: "warning"; text: string }
  | { type: "cart" }
  | {
      type: "order_preview";
      lines: { name: string; qty: number; price: number }[];
      total: number;
      eta?: string;
      confirmationId: string;
    }
  | {
      type: "confirmation";
      prompt: string;
      confirmationId: string;
    }
  | {
      type: "order_status";
      orderId: string;
      status: string;
      eta?: string;
    };

type Message = {
  id: number;
  role: "user" | "assistant";
  content: string;
  at: Date;
  blocks?: Block[];
  followUps?: string[];
  failed?: string;
};

type ChatAction = {
  type: string;
  [key: string]: unknown;
};

const INITIAL_PREFS: Prefs = {
  city: "",
  diet: "any",
  jain: false,
  vegan: false,
  allergens: [],
  budget: "500",
  cuisine: "",
  spice: "",
};

const inr = (amount: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(amount);

const primary =
  "rounded-xl bg-[#173F35] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#24584a] disabled:cursor-not-allowed disabled:opacity-40";

const card =
  "overflow-hidden rounded-2xl border border-[#dde6da] bg-white";

const field =
  "w-full rounded-xl border border-[#d5dfd3] bg-white px-3 py-3 text-sm";

/* -------------------------------------------------------------------------- */
/* Dietary checks                                                             */
/* -------------------------------------------------------------------------- */

function getDishIssues(dish: Dish, prefs: Prefs): string[] {
  const issues: string[] = [];

  const dishAllergens = (dish.allergens ?? []).map((item) =>
    item.toLowerCase().trim()
  );

  if (prefs.allergens.length && !Array.isArray(dish.allergens)) {
    issues.push("Allergen information unavailable");
  }

  for (const allergen of prefs.allergens) {
    const target = allergen.toLowerCase().trim();

    if (
      dishAllergens.some(
        (item) => item.includes(target) || target.includes(item)
      )
    ) {
      issues.push(`Contains ${allergen}`);
    }
  }

  if (prefs.diet === "veg" && dish.diet !== "veg") {
    issues.push("Not verified vegetarian");
  }

  if (prefs.diet === "egg" && !["veg", "egg"].includes(dish.diet ?? "")) {
    issues.push("Not suitable for eggetarian preference");
  }

  if (prefs.jain && dish.jain !== true) {
    issues.push("Not verified Jain-friendly");
  }

  // The current dataset contract does not have a verified vegan field.
  if (prefs.vegan) {
    issues.push("Vegan status needs ingredient verification");
  }

  return [...new Set(issues)];
}

/* -------------------------------------------------------------------------- */
/* Small UI components                                                        */
/* -------------------------------------------------------------------------- */

function Photo({
  src,
  alt,
  fallback,
}: {
  src?: string;
  alt: string;
  fallback?: ReactNode;
}) {
  if (src) {
    return (
      <img
        src={src}
        alt={alt}
        loading="lazy"
        className="h-36 w-full object-cover"
      />
    );
  }

  return (
    <div className="grid h-28 place-items-center bg-[#E8EFE7] text-[#75A66B]">
      {fallback ?? <Store size={32} />}
    </div>
  );
}


function Drawer({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;

    if (!dialog.open) {
      dialog.showModal();
    }

    return () => {
      if (dialog.open) dialog.close();
    };
  }, []);

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      aria-label={title}
      className="m-0 ml-auto h-dvh max-h-none w-full max-w-md overflow-y-auto bg-[#FAF8F2] p-6 text-[#26352E] backdrop:bg-black/40"
    >
      <div className="mb-6 flex items-center justify-between">
        <h2 className="text-2xl font-bold">{title}</h2>
        <button
          type="button"
          aria-label="Close"
          className="rounded-lg p-2 hover:bg-black/5"
          onClick={() => {
            ref.current?.close();
          }}
        >
          <X />
        </button>
      </div>
      {children}
    </dialog>
  );
}

function Option({
  selected,
  children,
  onClick,
  className = "",
}: {
  selected: boolean;
  children: ReactNode;
  onClick: () => void;
  className?: string;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={`rounded-xl border px-4 py-3 text-left text-sm transition ${
        selected
          ? "border-[#173F35] bg-[#E8EFE7] font-semibold text-[#173F35] ring-1 ring-[#173F35]"
          : "border-[#dde6da] bg-white hover:border-[#75A66B]"
      } ${className}`}
    >
      <span className="flex items-center justify-between gap-2">
        {children}
        {selected && <Check size={17} className="shrink-0" />}
      </span>
    </button>
  );
}

/* -------------------------------------------------------------------------- */
/* Guided onboarding                                                          */
/* -------------------------------------------------------------------------- */

function StepIndicator({ step }: { step: number }) {
  const steps = ["City", "Diet", "Taste", "Explore"];

  return (
    <div className="mb-8 flex items-center gap-2">
      {steps.map((label, index) => {
        const active = index === step;
        const complete = index < step;

        return (
          <div key={label} className="flex min-w-0 flex-1 items-center gap-2">
            <div
              className={`grid h-8 w-8 shrink-0 place-items-center rounded-full text-xs font-bold ${
                active || complete
                  ? "bg-[#173F35] text-white"
                  : "bg-[#e5eae3] text-[#718076]"
              }`}
            >
              {complete ? <Check size={15} /> : index + 1}
            </div>
            <span
              className={`hidden truncate text-xs sm:block ${
                active ? "font-bold text-[#173F35]" : "text-[#77847b]"
              }`}
            >
              {label}
            </span>
            {index < steps.length - 1 && (
              <div className="h-px min-w-2 flex-1 bg-[#dce4d9]" />
            )}
          </div>
        );
      })}
    </div>
  );
}

function GuidedSetup({
  prefs,
  setPrefs,
  step,
  setStep,
  onComplete,
}: {
  prefs: Prefs;
  setPrefs: (prefs: Prefs) => void;
  step: number;
  setStep: (step: number) => void;
  onComplete: () => void;
}) {
  const chip = (active: boolean) =>
    `rounded-full border px-4 py-2 text-sm transition ${
      active
        ? "border-[#173F35] bg-[#173F35] text-white"
        : "border-[#cfdacc] bg-white hover:border-[#75A66B]"
    }`;

  const canContinue =
    step === 0 ? Boolean(prefs.city) : true;

  return (
    <section className="mx-auto w-full max-w-2xl">
      <div className="rounded-[2rem] bg-[#E8EFE7] px-6 py-8 sm:px-10 sm:py-10">
        <div className="mb-5 flex items-center gap-2 text-[#173F35]">
          <Sparkles size={20} />
          <span className="text-sm font-semibold">Your food journey starts here</span>
        </div>

        <StepIndicator step={step} />

        {step === 0 && (
          <div className="space-y-5">
            <h1 className="font-serif text-4xl leading-tight text-[#173F35] sm:text-5xl">
              Where should we deliver?
            </h1>
            <p className="leading-7 text-[#43564b]">
              First, choose your city. Genie will use it to find restaurants
              and dishes available in your area.
            </p>

            <label className="block text-sm font-semibold">
              Select your city
              <select
                className={`${field} mt-2`}
                value={prefs.city}
                onChange={(event) =>
                  setPrefs({ ...prefs, city: event.target.value })
                }
              >
                <option value="">Choose your city</option>
                {CITIES.map((city) => (
                  <option key={city} value={city}>
                    {city}
                  </option>
                ))}
              </select>
            </label>

            <p className="text-xs text-[#5d6b63]">
              Restaurant availability and delivery estimates depend on your
              selected city.
            </p>
          </div>
        )}

        {step === 1 && (
          <div className="space-y-5">
            <h1 className="font-serif text-4xl leading-tight text-[#173F35] sm:text-5xl">
              What do you like to eat?
            </h1>
            <p className="leading-7 text-[#43564b]">
              Choose your dietary preference. Genie will use it when searching
              menus and checking dishes.
            </p>

            <div className="grid grid-cols-2 gap-3">
              {[
                { label: "No preference", value: "any" as Diet, emoji: "🍽️" },
                { label: "Vegetarian", value: "veg" as Diet, emoji: "🥬" },
                { label: "Eggetarian", value: "egg" as Diet, emoji: "🥚" },
                { label: "Non-vegetarian", value: "non-veg" as Diet, emoji: "🍗" },
              ].map((item) => (
                <Option
                  key={item.value}
                  selected={
                    prefs.diet === item.value &&
                    !prefs.jain &&
                    !prefs.vegan
                  }
                  onClick={() =>
                    setPrefs({
                      ...prefs,
                      diet: item.value,
                      jain: false,
                      vegan: false,
                    })
                  }
                >
                  <span>{item.emoji} {item.label}</span>
                </Option>
              ))}

              <Option
                selected={prefs.jain}
                onClick={() =>
                  setPrefs({
                    ...prefs,
                    diet: "veg",
                    jain: true,
                    vegan: false,
                  })
                }
              >
                🪷 Jain
              </Option>

              <Option
                selected={Boolean(prefs.vegan)}
                onClick={() =>
                  setPrefs({
                    ...prefs,
                    diet: "veg",
                    jain: false,
                    vegan: true,
                  })
                }
              >
                🌱 Vegan
              </Option>
            </div>

            <div className="border-t border-[#d7e2d4] pt-4">
              <h3 className="mb-3 font-semibold">Any allergies?</h3>
              <div className="flex flex-wrap gap-2">
                {ALLERGENS.map((allergen) => {
                  const selected = prefs.allergens.includes(allergen);

                  return (
                    <button
                      type="button"
                      key={allergen}
                      aria-pressed={selected}
                      className={chip(selected)}
                      onClick={() =>
                        setPrefs({
                          ...prefs,
                          allergens: selected
                            ? prefs.allergens.filter((x) => x !== allergen)
                            : [...prefs.allergens, allergen],
                        })
                      }
                    >
                      {allergen}
                    </button>
                  );
                })}
              </div>

              <label className="mt-4 block text-sm">
                Other ingredients to avoid
                <input
                  className={`${field} mt-2`}
                  placeholder="For example: mustard, coconut"
                  value={prefs.allergens
                    .filter((item) => !ALLERGENS.includes(item))
                    .join(", ")}
                  onChange={(event) => {
                    const other = event.target.value
                      .split(",")
                      .map((item) => item.trim())
                      .filter(Boolean);

                    setPrefs({
                      ...prefs,
                      allergens: [
                        ...prefs.allergens.filter((item) =>
                          ALLERGENS.includes(item)
                        ),
                        ...other,
                      ],
                    });
                  }}
                />
              </label>

              <p className="mt-3 text-xs leading-5 text-red-800">
                Allergen data can be incomplete. Always confirm serious
                allergies and cross-contamination risks with the restaurant.
              </p>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-6">
            <h1 className="font-serif text-4xl leading-tight text-[#173F35] sm:text-5xl">
              Let's personalise your food.
            </h1>
            <p className="leading-7 text-[#43564b]">
              Set a budget and choose the flavours you enjoy.
            </p>

            <div>
              <h3 className="mb-3 font-semibold">Your budget per order</h3>
              <div className="flex flex-wrap gap-2">
                {BUDGETS.map((budget) => (
                  <button
                    type="button"
                    key={budget}
                    aria-pressed={prefs.budget === budget}
                    className={chip(prefs.budget === budget)}
                    onClick={() => setPrefs({ ...prefs, budget })}
                  >
                    Up to ₹{budget}
                  </button>
                ))}
              </div>

              <label className="mt-3 block text-sm">
                Or enter a custom budget
                <input
                  type="number"
                  min="1"
                  className={`${field} mt-2`}
                  placeholder="Budget in rupees"
                  value={prefs.budget}
                  onChange={(event) =>
                    setPrefs({ ...prefs, budget: event.target.value })
                  }
                />
              </label>
            </div>

            <div>
              <h3 className="mb-3 font-semibold">Favourite cuisine</h3>
              <div className="grid grid-cols-2 gap-2">
                {CUISINES.map((cuisine) => (
                  <Option
                    key={cuisine}
                    selected={
                      (prefs.cuisine || "No preference") === cuisine
                    }
                    onClick={() =>
                      setPrefs({
                        ...prefs,
                        cuisine:
                          cuisine === "No preference" ? "" : cuisine,
                      })
                    }
                  >
                    {cuisine}
                  </Option>
                ))}
              </div>
            </div>

            <div>
              <h3 className="mb-3 font-semibold">How spicy do you like it?</h3>
              <div className="flex flex-wrap gap-2">
                {SPICE_LEVELS.map((spice) => (
                  <button
                    type="button"
                    key={spice}
                    aria-pressed={
                      (prefs.spice || "No preference") === spice
                    }
                    className={chip(
                      (prefs.spice || "No preference") === spice
                    )}
                    onClick={() =>
                      setPrefs({
                        ...prefs,
                        spice:
                          spice === "No preference" ? "" : spice,
                      })
                    }
                  >
                    {spice === "Mild"
                      ? "🌶️ Mild"
                      : spice === "Medium"
                        ? "🌶️🌶️ Medium"
                        : spice === "Spicy"
                          ? "🌶️🌶️🌶️ Spicy"
                          : "No preference"}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-5">
            <h1 className="font-serif text-4xl leading-tight text-[#173F35] sm:text-5xl">
              What are you in the mood for?
            </h1>
            <p className="leading-7 text-[#43564b]">
              Choose a starting point. Genie will search restaurants and
              menus using your preferences.
            </p>

            <div className="grid gap-3 sm:grid-cols-2">
              {[
                ["🍳", "Breakfast", "Find breakfast options"],
                ["🍛", "Lunch", "Find lunch options"],
                ["🌙", "Dinner", "Find dinner options"],
                ["🥗", "Healthy food", "Find healthy meals"],
                ["⭐", "Popular dishes", "Find popular dishes"],
                ["🏪", "Explore restaurants", "Explore restaurants"],
                ["💰", "Budget meals", "Find meals within my budget"],
                ["🎲", "Surprise me", "Surprise me with a suitable dish"],
              ].map(([emoji, title, prompt]) => (
                <Option
                  key={title}
                  selected={false}
                  className="min-h-16"
                  onClick={() => onCompleteWithPrompt(prompt)}
                >
                  <span className="flex items-center gap-3">
                    <span className="text-xl">{emoji}</span>
                    <span>{title}</span>
                  </span>
                </Option>
              ))}
            </div>
          </div>
        )}

        <div className="mt-8 flex items-center justify-between gap-3 border-t border-[#d7e2d4] pt-5">
          {step > 0 ? (
            <button
              type="button"
              className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold text-[#173F35] hover:bg-white/60"
              onClick={() => setStep(step - 1)}
            >
              <ArrowLeft size={17} />
              Back
            </button>
          ) : (
            <span className="text-xs text-[#718076]">
              Step {step + 1} of 4
            </span>
          )}

          {step < 3 && (
            <button
              type="button"
              disabled={!canContinue}
              className={`${primary} flex items-center gap-2`}
              onClick={() => setStep(step + 1)}
            >
              Continue
              <ChevronRight size={17} />
            </button>
          )}
        </div>
      </div>
    </section>
  );

  function onCompleteWithPrompt(prompt: string) {
    onComplete();
    // The parent starts the search after the setup panel is dismissed.
    window.dispatchEvent(
      new CustomEvent("twiggy-start-search", { detail: prompt })
    );
  }
}

/* -------------------------------------------------------------------------- */
/* Restaurant and menu result blocks                                          */
/* -------------------------------------------------------------------------- */


function BlockView({
  block,
  prefs,
  add,
  send,
  openCart,
  busy,
  used,
}: {
  block: Block;
  prefs: Prefs;
  add: (dish: Dish) => void;
  send: (text: string, action?: ChatAction) => void;
  openCart: () => void;
  busy: boolean;
  used: string[];
}) {
  const cardStyle =
    "group overflow-hidden rounded-2xl border border-[#e1e9df] bg-white shadow-sm transition-all duration-300 ease-out hover:-translate-y-1 hover:border-[#b8ceb4] hover:shadow-lg motion-reduce:transition-none";

  const buttonStyle =
    "rounded-xl bg-[#173F35] px-4 py-3 font-semibold text-white shadow-sm transition-all duration-200 hover:bg-[#24594b] hover:shadow-md active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 motion-reduce:transition-none";

  const pillStyle =
    "rounded-full border border-[#dce8d9] bg-[#E8EFE7] px-3 py-1 text-xs font-medium text-[#315b43]";

  if (block.type === "warning") {
    return (
      <div
        role="alert"
        className="flex gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 shadow-sm"
      >
        <AlertTriangle className="h-5 w-5 shrink-0" />
        <p>{block.text}</p>
      </div>
    );
  }

  if (block.type === "restaurants") {
    return (
      <div className="grid gap-4 sm:grid-cols-2">
        {block.items.map((restaurant) => (
          <article key={restaurant.id} className={cardStyle}>
            <div className="relative overflow-hidden">
              <div className="transition-transform duration-500 group-hover:scale-105 motion-reduce:transition-none">
                <Photo src={restaurant.imageUrl} alt={restaurant.name} />
              </div>

              {restaurant.isOpen != null && (
                <span
                  className={`absolute left-3 top-3 rounded-full px-3 py-1 text-xs font-bold shadow-sm ${
                    restaurant.isOpen
                      ? "bg-white text-green-800"
                      : "bg-white text-red-700"
                  }`}
                >
                  <span className="mr-1">●</span>
                  {restaurant.isOpen ? "Open now" : "Closed"}
                </span>
              )}
            </div>

            <div className="space-y-3 p-4">
              <div>
                <h3 className="text-base font-bold text-[#173F35]">
                  {restaurant.name}
                </h3>

                <p className="mt-1 text-sm text-[#718078]">
                  {restaurant.cuisine}
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                {restaurant.rating != null && (
                  <span className={pillStyle}>
                    ★ {restaurant.rating}
                  </span>
                )}
                {restaurant.eta && (
                  <span className={pillStyle}>
                    ◷ {restaurant.eta}
                  </span>
                )}
                {restaurant.priceRange && (
                  <span className={pillStyle}>
                    {restaurant.priceRange}
                  </span>
                )}
              </div>

              <button
                type="button"
                disabled={busy}
                className={`${buttonStyle} w-full`}
                onClick={() =>
                  send(`Show me the menu for ${restaurant.name}`, {
                    type: "view_menu",
                    restaurantId: restaurant.id,
                  })
                }
              >
                Explore menu <span className="ml-1">→</span>
              </button>
            </div>
          </article>
        ))}
      </div>
    );
  }

  if (block.type === "menu") {
    return (
      <div className="grid gap-4 sm:grid-cols-2">
        {block.items.map((dish) => {
          const issues = getDishIssues(dish, prefs);

          return (
            <article key={dish.id} className={cardStyle}>
              <div className="relative overflow-hidden">
                <div className="transition-transform duration-500 group-hover:scale-105 motion-reduce:transition-none">
                  <Photo
                    src={dish.imageUrl}
                    alt={dish.name}
                    fallback={
                      <div className="flex h-full min-h-36 items-center justify-center bg-[#E8EFE7] text-[#75A66B]">
                        <UtensilsCrossed size={36} />
                      </div>
                    }
                  />
                </div>

                {dish.jain && (
                  <span className="absolute left-3 top-3 rounded-full bg-white px-3 py-1 text-xs font-bold text-green-800 shadow-sm">
                    Jain friendly
                  </span>
                )}
              </div>

              <div className="space-y-3 p-4">
                <div className="flex items-start justify-between gap-3">
                  <h3 className="text-base font-bold leading-snug text-[#173F35]">
                    {dish.name}
                  </h3>

                  <span className="shrink-0 rounded-lg bg-[#f1f5ed] px-3 py-1.5 text-sm font-extrabold text-[#315b43]">
                    {inr(dish.price)}
                  </span>
                </div>

                {dish.description && (
                  <p className="text-sm leading-relaxed text-[#718078]">
                    {dish.description}
                  </p>
                )}

                <div className="flex flex-wrap gap-2">
                  {dish.diet && (
                    <span className={pillStyle}>{dish.diet}</span>
                  )}

                  {dish.spice != null && (
                    <span className={pillStyle}>
                      🌶️ Spice {dish.spice}/3
                    </span>
                  )}

                  {dish.jain && (
                    <span className={pillStyle}>Jain-friendly</span>
                  )}
                </div>

                <div className="rounded-xl bg-[#f8f9f5] p-3">
                  <p className="mb-1 text-xs font-bold uppercase tracking-wide text-[#536b5b]">
                    Allergen information
                  </p>
                  <p className="text-xs leading-relaxed text-[#718078]">
                    {dish.allergens
                      ? dish.allergens.join(", ") || "None listed"
                      : "Information unavailable"}
                  </p>
                </div>

                {issues.length > 0 && (
                  <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-semibold text-red-700">
                    <span className="mr-1">⚠</span>
                    Cannot add: {issues.join("; ")}
                  </div>
                )}

                <button
                  type="button"
                  disabled={busy || issues.length > 0}
                  className={`${buttonStyle} w-full`}
                  onClick={() => add(dish)}
                >
                  <span className="mr-2">＋</span>
                  Add to cart
                </button>
              </div>
            </article>
          );
        })}
      </div>
    );
  }

  if (block.type === "cart") {
    return (
      <button
        type="button"
        className={buttonStyle}
        onClick={openCart}
      >
        <ShoppingBag className="mr-2 inline" size={18} />
        Open cart →
      </button>
    );
  }

  if (block.type === "order_status") {
    return (
      <div className={`${cardStyle} p-5`} role="status">
        <div className="mb-3 flex items-center gap-3">
          <div className="rounded-full bg-[#E8EFE7] p-3 text-[#315b43]">
            <ShoppingBag size={22} />
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-[#718078]">
              Order update
            </p>
            <h3 className="font-bold text-[#173F35]">
              Order {block.orderId}
            </h3>
          </div>
        </div>

        <p className="rounded-xl bg-[#f1f5ed] p-3 text-sm font-semibold text-[#315b43]">
          {block.status}
        </p>

        {block.eta && (
          <p className="mt-3 text-sm text-[#718078]">
            Estimated arrival: <b>{block.eta}</b>
          </p>
        )}
      </div>
    );
  }

  if (block.type === "order_preview") {
    return (
      <div className={`${cardStyle} space-y-4 p-5`}>
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-[#75A66B]">
            Almost there!
          </p>
          <h3 className="mt-1 text-lg font-extrabold text-[#173F35]">
            Review your order
          </h3>
        </div>

        <div className="space-y-3">
          {block.lines.map((line, index) => (
            <div
              key={index}
              className="flex justify-between gap-3 text-sm"
            >
              <span className="text-[#536b5b]">
                {line.qty} × {line.name}
              </span>
              <b className="shrink-0 text-[#173F35]">
                {inr(line.price * line.qty)}
              </b>
            </div>
          ))}
        </div>

        <div className="flex justify-between border-t border-[#e1e9df] pt-4 text-base font-extrabold text-[#173F35]">
          <span>Total</span>
          <span>{inr(block.total)}</span>
        </div>

        {block.eta && (
          <p className="text-sm text-[#718078]">
            Estimated delivery: {block.eta}
          </p>
        )}

        <div className="rounded-xl bg-[#f1f5ed] p-3 text-xs leading-relaxed text-[#536b5b]">
          Your order will only be placed after you confirm. This confirmation may expire.
        </div>

        <button
          type="button"
          disabled={busy || used.includes(block.confirmationId)}
          className={`${buttonStyle} w-full`}
          onClick={() =>
            send("Yes, confirm and place this order", {
              type: "confirm_order",
              confirmationId: block.confirmationId,
            })
          }
        >
          {used.includes(block.confirmationId)
            ? "Confirmation submitted"
            : "✓ Confirm and place order"}
        </button>
      </div>
    );
  }

  return (
    <div className={`${cardStyle} space-y-4 p-5`}>
      <p className="text-sm text-[#536b5b]">{block.prompt}</p>

      <button
        type="button"
        disabled={busy || used.includes(block.confirmationId)}
        className={`${buttonStyle} w-full`}
        onClick={() =>
          send("Yes, confirm and place this order", {
            type: "confirm_order",
            confirmationId: block.confirmationId,
          })
        }
      >
        Confirm and place order
      </button>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Cart panel                                                                 */
/* -------------------------------------------------------------------------- */

function Cart({
  lines,
  change,
  review,
  busy,
}: {
  lines: CartLine[];
  change: (id: string, by: number) => void;
  review: () => void;
  busy: boolean;
}) {
  if (!lines.length) {
    return (
      <div className="rounded-2xl border border-dashed border-[#cfdacc] p-6 text-center">
        <ShoppingBag size={32} className="mx-auto mb-3 text-[#75A66B]" />
        <h3 className="font-semibold">Your cart is empty</h3>
        <p className="mt-2 text-sm text-[#5d6b63]">
          Explore a menu and add something delicious.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {lines.map((line) => (
        <div
          key={line.id}
          className="flex items-center gap-3 rounded-2xl bg-white p-3 text-sm"
        >
          <div className="min-w-0 flex-1">
            <b>{line.name}</b>
            <p className="text-[#5d6b63]">
              {inr(line.price)} each · {inr(line.price * line.qty)}
            </p>
          </div>

          <button
            type="button"
            aria-label={`Remove one ${line.name}`}
            onClick={() => change(line.id, -1)}
          >
            <Minus size={18} />
          </button>

          <span>{line.qty}</span>

          <button
            type="button"
            aria-label={`Add one ${line.name}`}
            onClick={() => change(line.id, 1)}
          >
            <Plus size={18} />
          </button>
        </div>
      ))}

      <p className="flex justify-between text-lg font-bold">
        <span>Draft item total</span>
        <span>
          {inr(lines.reduce((sum, line) => sum + line.price * line.qty, 0))}
        </span>
      </p>

      <p className="text-xs leading-5 text-[#5d6b63]">
        The commerce backend must validate availability, price, budget and
        dietary restrictions before creating the actual order.
      </p>

      <button
        type="button"
        disabled={busy}
        className={`${primary} w-full`}
        onClick={review}
      >
        Review order with Genie
      </button>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Main page                                                                  */
/* -------------------------------------------------------------------------- */

export default function Home() {
  const [prefs, setPrefs] = useState<Prefs>(INITIAL_PREFS);
  const [setupStep, setSetupStep] = useState(0);
  const [setupComplete, setSetupComplete] = useState(false);

  const [messages, setMessages] = useState<Message[]>([]);
  const [chats, setChats] = useState<
    { id: number; title: string; messages: Message[] }[]
  >([]);
  const [chatId, setChatId] = useState(1);

  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);

  const [cart, setCart] = useState<CartLine[]>([]);
  const [used, setUsed] = useState<string[]>([]);

  const [panel, setPanel] = useState<"cart" | "prefs" | null>(null);
  useEffect(() => {
  console.log("CURRENT PANEL:", panel);
}, [panel]);
  const [menuOpen, setMenuOpen] = useState(false);
  const [notice, setNotice] = useState("");

  const [sessionReady, setSessionReady] = useState(false);
  const [sessionError, setSessionError] = useState("");

  const end = useRef<HTMLDivElement>(null);

  /* Restore browser preferences. */

  useEffect(() => {
    try {
      const saved = localStorage.getItem("twiggy-prefs");
      if (saved) {
        const parsed = JSON.parse(saved) as Partial<Prefs>;
        setPrefs((current) => ({ ...current, ...parsed }));
        if (parsed.city) setSetupStep(1);
      }
    } catch {
      // Ignore invalid local storage.
    }
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem("twiggy-prefs", JSON.stringify(prefs));
    } catch {
      // Storage may be disabled.
    }
  }, [prefs]);

  useEffect(() => {
    if (messages.length) {
      end.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, busy]);

  /* Start authenticated evaluation session. */

  useEffect(() => {
    let active = true;

    async function startSession() {
      try {
        const response = await fetch("/api/session", {
          method: "POST",
        });

        const data = await response.json().catch(() => null);

        if (!response.ok) {
          throw new Error(data?.error || "Could not start your session.");
        }

        if (!active) return;
        setSessionReady(true);
        setSessionError("");
      } catch (error) {
        if (!active) return;
        setSessionError(
          error instanceof Error
            ? error.message
            : "Unable to start your session."
        );
      }
    }

    void startSession();

    return () => {
      active = false;
    };
  }, []);

  /* ------------------------------------------------------------------------ */
  /* Send messages to Genie                                                   */
  /* ------------------------------------------------------------------------ */

  async function send(text: string, action?: ChatAction) {
    const message = text.trim();

    if (!message || lock.current) return;

    if (!sessionReady) {
      setNotice(sessionError || "Starting your secure session…");
      return;
    }

    if (!prefs.city) {
      setNotice("Please select your city first.");
      setSetupComplete(false);
      setSetupStep(0);
      return;
    }

    if (
      action?.type === "preview_order" &&
      cart.some((line) => getDishIssues(line, prefs).length > 0)
    ) {
      setNotice("Your cart has items that conflict with your preferences.");
      return;
    }

    const confirmationId =
      typeof action?.confirmationId === "string"
        ? action.confirmationId
        : null;

    if (confirmationId && used.includes(confirmationId)) {
      setNotice("This confirmation has already been submitted.");
      return;
    }

    if (confirmationId) {
      setUsed((current) => [...current, confirmationId]);
    }

    lock.current = true;
    setBusy(true);
    setInput("");
    setPanel(null);
    setMenuOpen(false);
    setNotice("");

    const userMessage: Message = {
      id: Date.now(),
      role: "user",
      content: message,
      at: new Date(),
    };

    setMessages((current) => [...current, userMessage]);

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message,
          action,
          preferences: prefs,
          cart,
          history: messages
            .filter((item) => !item.failed)
            .map(({ role, content }) => ({ role, content })),
        }),
      });

      const data = await response.json().catch(() => null);

      if (!response.ok || !data) {
        throw new Error(
          data?.error ||
            (response.status === 401
              ? "Your session expired. Refresh and try again."
              : "The assistant could not reply.")
        );
      }

      setMessages((current) => [
        ...current,
        {
          id: Date.now() + 1,
          role: "assistant",
          content:
            typeof data.reply === "string"
              ? data.reply
              : "I couldn't prepare a response.",
          at: new Date(),
          blocks: Array.isArray(data.blocks)
            ? data.blocks.filter(
                (block: Block) =>
                  block &&
                  typeof block === "object" &&
                  [
                    "restaurants",
                    "menu",
                    "warning",
                    "cart",
                    "order_preview",
                    "confirmation",
                    "order_status",
                  ].includes(block.type)
              )
            : [],
          followUps: Array.isArray(data.suggestions)
            ? data.suggestions.filter(
                (value: unknown): value is string =>
                  typeof value === "string"
              )
            : [],
        },
      ]);
    } catch (error) {
      setMessages((current) => [
        ...current,
        {
          id: Date.now() + 1,
          role: "assistant",
          content: confirmationId
            ? "I couldn't verify whether the order was placed. Please check My orders before attempting another order."
            : error instanceof Error
              ? error.message
              : "Unable to connect to Genie.",
          at: new Date(),
          failed: confirmationId ? undefined : message,
        },
      ]);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  /* Listen for the selected discovery option. */

  useEffect(() => {
    function handleSearch(event: Event) {
      const custom = event as CustomEvent<string>;
      if (!custom.detail) return;

      const profileSummary = [
        `City: ${prefs.city}`,
        `Diet: ${prefs.vegan ? "vegan" : prefs.jain ? "Jain" : prefs.diet}`,
        `Allergens to avoid: ${prefs.allergens.join(", ") || "none specified"}`,
        `Budget: ₹${prefs.budget || "not specified"}`,
        `Cuisine: ${prefs.cuisine || "no preference"}`,
        `Spice: ${prefs.spice || "no preference"}`,
      ].join(". ");

      void send(
        `${custom.detail}. Use my selected profile: ${profileSummary}. Search actual restaurants and menus using the available tools. Do not invent restaurants, dishes, prices, ratings or availability.`
      );
    }

    window.addEventListener("twiggy-start-search", handleSearch);
    return () =>
      window.removeEventListener("twiggy-start-search", handleSearch);
  }, [prefs, sessionReady, messages, cart, used]);

  /* ------------------------------------------------------------------------ */
  /* Guided flow                                                              */
  /* ------------------------------------------------------------------------ */

  function completeSetup() {
    setSetupComplete(true);
    setNotice("");
  }

  function startDiscovery(prompt: string) {
    completeSetup();

    const profileSummary = [
      `City: ${prefs.city}`,
      `Diet: ${prefs.vegan ? "vegan" : prefs.jain ? "Jain" : prefs.diet}`,
      `Allergens to avoid: ${prefs.allergens.join(", ") || "none specified"}`,
      `Budget: ₹${prefs.budget || "not specified"}`,
      `Cuisine: ${prefs.cuisine || "no preference"}`,
      `Spice: ${prefs.spice || "no preference"}`,
    ].join(". ");

    void send(
      `${prompt}. My selected profile is: ${profileSummary}. Use the available MCP tools to search actual restaurant and menu data. Never invent results.`
    );
  }

  /* ------------------------------------------------------------------------ */
  /* Draft cart                                                               */
  /* ------------------------------------------------------------------------ */

  function addDish(dish: Dish) {
    if (
      cart.length &&
      cart[0].restaurantId !== dish.restaurantId
    ) {
      setNotice(
        "Your cart has dishes from another restaurant. Empty it before adding this dish."
      );
      return;
    }

    const issues = getDishIssues(dish, prefs);

    if (issues.length) {
      setNotice(`Cannot add this dish: ${issues.join("; ")}`);
      return;
    }

    setCart((current) =>
      current.some((line) => line.id === dish.id)
        ? current.map((line) =>
            line.id === dish.id
              ? { ...line, qty: line.qty + 1 }
              : line
          )
        : [...current, { ...dish, qty: 1 }]
    );

    setNotice(`${dish.name} added to your draft cart.`);
  }

  function changeQuantity(id: string, amount: number) {
    setCart((current) =>
      current
        .map((line) =>
          line.id === id
            ? { ...line, qty: Math.max(0, line.qty + amount) }
            : line
        )
        .filter((line) => line.qty > 0)
    );
  }

  const count = cart.reduce((sum, line) => sum + line.qty, 0);

  /* ------------------------------------------------------------------------ */
  /* Chat management                                                          */
  /* ------------------------------------------------------------------------ */

  function openChat(id?: number) {
    if (messages.length) {
      setChats((current) => [
        {
          id: chatId,
          title:
            messages.find((item) => item.role === "user")?.content.slice(0, 45) ||
            "New conversation",
          messages,
        },
        ...current.filter((chat) => chat.id !== chatId),
      ]);
    }

    if (id == null) {
      setChatId(Date.now());
      setMessages([]);
    } else {
      const found = chats.find((chat) => chat.id === id);
      setChatId(found?.id ?? Date.now());
      setMessages(found?.messages ?? []);
    }
  }

  const restrictions = [
    prefs.city,
    prefs.vegan
      ? "Vegan"
      : prefs.jain
        ? "Jain"
        : prefs.diet !== "any"
          ? prefs.diet
          : null,
    prefs.allergens.length
      ? `Avoiding ${prefs.allergens.join(", ")}`
      : null,
    prefs.budget ? `₹${prefs.budget}` : null,
  ]
    .filter(Boolean)
    .join(" · ");

  /* ------------------------------------------------------------------------ */
  /* Render                                                                   */
  /* ------------------------------------------------------------------------ */

  return (
    <div className="flex h-dvh overflow-hidden bg-[#FAF8F2] text-[#26352E] [&_:focus-visible]:outline [&_:focus-visible]:outline-2 [&_:focus-visible]:outline-offset-2 [&_:focus-visible]:outline-[#75A66B]">
      {/* Sidebar */}
      <aside
        className={`${
          menuOpen ? "flex" : "hidden"
        } fixed inset-y-0 left-0 z-30 w-72 flex-col bg-[#173F35] p-3 text-[#FAF8F2] md:static md:flex md:w-64`}
      >
        <div className="mb-5 flex items-center gap-3 px-2 py-3">
          <Leaf className="text-[#a9d39f]" />
          <span className="text-lg font-bold">Twiggy Genie</span>
        </div>

        <button
          type="button"
          className={`${primary} flex items-center gap-2 bg-[#75A66B] text-[#10281f] hover:bg-[#8bbb81]`}
          disabled={busy}
          onClick={() => openChat()}
        >
          <Plus size={18} />
          New chat
        </button>

        <button
          type="button"
          className="mt-2 flex items-center gap-3 rounded-xl px-3 py-3 text-left text-sm hover:bg-white/10"
          onClick={() =>
            startDiscovery("Explore restaurants in my selected city")
          }
        >
          <Store size={18} />
          Explore restaurants
        </button>

        <button
          type="button"
          className="flex items-center gap-3 rounded-xl px-3 py-3 text-left text-sm hover:bg-white/10"
          onClick={() => void send("Show my orders")}
        >
          <Package size={18} />
          My orders
        </button>

        <button
          type="button"
          className="flex items-center gap-3 rounded-xl px-3 py-3 text-left text-sm hover:bg-white/10"
          onClick={() => setPanel("cart")}
        >
          <ShoppingBag size={18} />
          My cart ({count})
        </button>

        <button
          type="button"
          className="flex items-center gap-3 rounded-xl px-3 py-3 text-left text-sm hover:bg-white/10"
          onClick={() => setPanel("prefs")}
        >
          <Salad size={18} />
          Dietary preferences
        </button>

        <div className="mt-5 border-t border-white/15 pt-4">
          <p className="px-3 text-xs text-[#b9cbbf]">Recent conversations</p>

          {chats.map((chat) => (
            <button
              type="button"
              key={chat.id}
              disabled={busy}
              onClick={() => openChat(chat.id)}
              className="flex w-full items-center gap-2 truncate rounded-xl px-3 py-2.5 text-left text-sm hover:bg-white/10"
            >
              <MessageSquare size={16} />
              <span className="truncate">{chat.title}</span>
            </button>
          ))}

          {!chats.length && (
            <p className="px-3 py-2 text-xs text-[#b9cbbf]">
              Your conversations will appear here.
            </p>
          )}
        </div>

        <div className="mt-auto border-t border-white/15 pt-4 text-sm text-[#b9cbbf]">
          <p className="px-3">Twiggy Genie · AI food assistant</p>
        </div>
      </aside>

      {menuOpen && (
        <button
          type="button"
          aria-label="Close navigation"
          className="fixed inset-0 z-20 bg-black/40 md:hidden"
          onClick={() => setMenuOpen(false)}
        />
      )}

      {/* Main application */}
      <main className="flex min-w-0 flex-1 flex-col">
        <header className="relative z-30 flex min-h-14 items-center gap-3 border-b border-[#e3e9df] px-4 py-3">
          <button
            type="button"
            aria-label="Open menu"
            className="rounded-lg p-1 md:hidden"
            onClick={() => setMenuOpen(true)}
          >
            <Menu />
          </button>

          <button
            type="button"
            className="min-w-0 flex-1 truncate text-left text-sm"
            onClick={() => setPanel("prefs")}
          >
            {restrictions || "Choose your city and food preferences"}
          </button>

          <button
            type="button"
            aria-label={`Cart with ${count} items`}
            className="flex items-center gap-1 rounded-lg p-2 text-sm font-bold hover:bg-[#E8EFE7]"
            onClick={() => setPanel("cart")}
          >
            <ShoppingBag size={20} />
            {count}
          </button>
        </header>

        <div className="flex-1 overflow-y-auto px-4">
          <div className="mx-auto max-w-3xl space-y-6 py-7">
            {/* Guided welcome and preferences */}
            {!setupComplete && (
              <>
                <div className="mb-2 text-center">
                  <div className="mb-3 inline-flex items-center gap-2 rounded-full bg-[#E8EFE7] px-4 py-2 text-xs font-semibold text-[#173F35]">
                    <Sparkles size={15} />
                    Your personal AI food genie
                  </div>
                  <p className="text-sm text-[#6d7a72]">
                    A few quick choices. Then Genie takes care of the discovery.
                  </p>
                </div>

                <GuidedSetup
                  prefs={prefs}
                  setPrefs={setPrefs}
                  step={setupStep}
                  setStep={setSetupStep}
                  onComplete={completeSetup}
                />
              </>
            )}

            {/* Chat and discovery after setup */}
            {setupComplete && messages.length === 0 && (
              <section className="rounded-[2rem] bg-[#E8EFE7] px-6 py-9 sm:px-10">
                <div className="mb-4 flex items-center gap-2 text-[#173F35]">
                  <Sparkles />
                  <span className="text-sm font-semibold">
                    Genie is ready
                  </span>
                </div>

                <h1 className="font-serif text-4xl leading-tight text-[#173F35] sm:text-5xl">
                  What would you like to eat today?
                </h1>

                <p className="mt-4 text-sm leading-6 text-[#43564b]">
                  Searching in {prefs.city}. Your selected preferences will
                  guide restaurant and menu recommendations.
                </p>

                <div className="mt-6 flex flex-wrap gap-2 text-xs">
                  {prefs.diet !== "any" && (
                    <span className="rounded-full bg-white px-3 py-2">
                      {prefs.vegan
                        ? "Vegan"
                        : prefs.jain
                          ? "Jain"
                          : prefs.diet}
                    </span>
                  )}
                  <span className="rounded-full bg-white px-3 py-2">
                    Budget ₹{prefs.budget || "Any"}
                  </span>
                  {prefs.cuisine && (
                    <span className="rounded-full bg-white px-3 py-2">
                      {prefs.cuisine}
                    </span>
                  )}
                  {prefs.spice && (
                    <span className="rounded-full bg-white px-3 py-2">
                      {prefs.spice}
                    </span>
                  )}
                  {prefs.allergens.map((allergen) => (
                    <span
                      key={allergen}
                      className="rounded-full bg-white px-3 py-2"
                    >
                      No {allergen}
                    </span>
                  ))}
                </div>

                <button
                  type="button"
                  className="mt-6 text-sm font-semibold text-[#173F35] underline"
                  onClick={() => {
                    setSetupComplete(false);
                    setSetupStep(1);
                  }}
                >
                  Edit my preferences
                </button>
              </section>
            )}

            {messages.map((message) => (
              <div
                key={message.id}
                className={`flex gap-3 ${
                  message.role === "user" ? "justify-end" : ""
                }`}
              >
                {message.role === "assistant" && (
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[#173F35] text-white">
                    <Leaf size={16} />
                  </span>
                )}

                <div
                  className={`min-w-0 space-y-3 ${
                    message.role === "user"
                      ? "max-w-[85%]"
                      : "flex-1"
                  }`}
                >
                  {message.content && (
                    <p
                      className={`whitespace-pre-wrap rounded-2xl px-4 py-3 text-sm leading-6 ${
                        message.role === "user"
                          ? "bg-[#173F35] text-white"
                          : "border border-[#dde6da] bg-white"
                      }`}
                    >
                      {message.content}
                    </p>
                  )}

                  {message.blocks?.map((block, index) => (
                    <BlockView
                      key={`${message.id}-${index}`}
                      block={block}
                      prefs={prefs}
                      add={addDish}
                      send={send}
                      openCart={() => setPanel("cart")}
                      busy={busy}
                      used={used}
                    />
                  ))}

                  {message.failed && (
                    <button
                      type="button"
                      disabled={busy}
                      className={primary}
                      onClick={() => void send(message.failed!)}
                    >
                      Try again
                    </button>
                  )}

                  {message.followUps?.map((followUp) => (
                    <button
                      type="button"
                      key={followUp}
                      disabled={busy}
                      className="mr-2 rounded-full border border-[#75A66B] px-3 py-2 text-xs hover:bg-[#E8EFE7]"
                      onClick={() => void send(followUp)}
                    >
                      {followUp}
                    </button>
                  ))}

                  <time className="block text-xs text-[#6d7a72]">
                    {message.at.toLocaleTimeString("en-IN", {
                      hour: "numeric",
                      minute: "2-digit",
                    })}
                  </time>
                </div>
              </div>
            ))}

            {busy && (
              <p role="status" className="flex items-center gap-2 text-sm">
                <Leaf className="motion-safe:animate-bounce" size={18} />
                Genie is finding the right food for you…
              </p>
            )}

            <div ref={end} />
          </div>
        </div>

        {/* Chat remains available after the guided setup. */}
        {setupComplete && (
          <form
            className="mx-auto w-full max-w-3xl px-4 pb-4"
            onSubmit={(event) => {
              event.preventDefault();
              void send(input);
            }}
          >
            <p role="status" className="min-h-5 text-xs text-[#6d7a72]">
              {notice || sessionError}
            </p>

            <div className="flex gap-2 rounded-2xl border border-[#cfdacc] bg-white p-2 shadow-sm">
              <input
                aria-label="Message Genie"
                value={input}
                onChange={(event) => setInput(event.target.value)}
                placeholder="Ask Genie anything about food…"
                disabled={busy || !sessionReady}
                className="min-w-0 flex-1 bg-transparent px-2 text-sm outline-none"
              />

              <button
                type="submit"
                aria-label="Send message"
                className={primary}
                disabled={busy || !sessionReady || !input.trim()}
              >
                <ArrowUp size={18} />
              </button>
            </div>
          </form>
        )}

        {!sessionReady && (
          <p role="status" className="px-4 pb-3 text-center text-xs text-[#6d7a72]">
            {sessionError || "Connecting to your secure Twiggy session…"}
          </p>
        )}
      </main>

      {/* Cart drawer */}
      {panel === "cart" && (
        <Drawer title="Your cart" onClose={() => setPanel(null)}>
          <Cart
            lines={cart}
            change={changeQuantity}
            busy={busy}
            review={() => {
              const summary = cart
                .map(
                  (line) =>
                    `${line.qty} x ${line.name} (dish ID ${line.id}, restaurant ID ${line.restaurantId})`
                )
                .join("; ");

              void send(
                `Review my cart and prepare an order preview. Items: ${summary}. Validate all items against my authenticated profile, current menu, restaurant availability, budget and allergen restrictions. Do not place the order until I explicitly confirm.`,
                { type: "preview_order" }
              );
            }}
          />

          {cart.length > 0 && (
            <button
              type="button"
              className="mt-5 text-sm text-red-700 underline"
              onClick={() => {
                setCart([]);
                setNotice("Cart emptied.");
              }}
            >
              Empty cart
            </button>
          )}
        </Drawer>
      )}

      {/* Preferences drawer */}
      {panel === "prefs" && (
        <Drawer
          title="My food preferences"
          onClose={() => setPanel(null)}
        >
          <div className="space-y-5">
            <label className="block text-sm font-semibold">
              City
              <select
                className={`${field} mt-2`}
                value={prefs.city}
                onChange={(event) =>
                  setPrefs({ ...prefs, city: event.target.value })
                }
              >
                <option value="">Choose city</option>
                {CITIES.map((city) => (
                  <option key={city}>{city}</option>
                ))}
              </select>
            </label>

            <button
              type="button"
              className={`${primary} w-full`}
              onClick={() => {
                setPanel(null);
                setSetupComplete(false);
                setSetupStep(1);
              }}
            >
              Edit all preferences
            </button>
          </div>
        </Drawer>
      )}
    </div>
  );
}
