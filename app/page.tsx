"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { auth } from "@/lib/firebase";
import { signOut } from "firebase/auth";

export default function Home() {
  const router = useRouter();

  useEffect(() => {
    const logoutAndRedirect = async () => {
      try {
        if (auth) {
          await signOut(auth); // 🔥 force logout
        }
      } catch {
        console.log("Already logged out");
      }

      router.replace("/login"); // 🚀 always go login
    };

    logoutAndRedirect();
  }, [router]);

  return null;
}
