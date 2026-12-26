
import { NextResponse } from "next/server";

export async function POST() {
  try {
    const commerceUrl = process.env.COMMERCE_API_URL;

    if (!commerceUrl) {
      return NextResponse.json(
        { error: "Commerce API URL is not configured." },
        { status: 500 }
      );
    }

    const response = await fetch(`${commerceUrl}/api/eval/token`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        diet: "veg",
        allergens: ["peanuts"],
        city: "Bengaluru",
        budget: 500,
      }),
      cache: "no-store",
    });

    if (!response.ok) {
      return NextResponse.json(
        { error: "Could not create evaluation session." },
        { status: response.status }
      );
    }

    const data = await response.json();

    if (!data.token) {
      return NextResponse.json(
        { error: "Evaluation token missing from API response." },
        { status: 502 }
      );
    }

    const result = NextResponse.json({
      success: true,
      profile: {
        diet: "veg",
        allergens: ["peanuts"],
        city: "Bengaluru",
        budget: 500,
      },
    });

    result.cookies.set("twiggy_token", data.token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
      path: "/",
      maxAge: 60 * 60 * 2,
    });

    return result;
  } catch {
    return NextResponse.json(
      { error: "Unable to connect to Commerce API." },
      { status: 500 }
    );
  }
}
