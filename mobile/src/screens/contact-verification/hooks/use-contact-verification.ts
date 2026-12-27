import { useEffect, useState } from "react";
import { useProfile } from "../../profile/hooks/use-profile";

export function useContactVerification() {
  const state = useProfile();
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [codes, setCodes] = useState({ email: "", phone: "" });
  const [sent, setSent] = useState({ email: false, phone: false });
  useEffect(() => {
    if (state.profile) { setEmail(state.profile.email); setPhone(state.profile.phone ?? ""); }
  }, [state.profile]);
  async function send(channel: "email" | "phone") {
    const success = await state.send(channel, channel === "email" ? email : phone);
    if (success) setSent((previous) => ({ ...previous, [channel]: true }));
  }
  async function verify(channel: "email" | "phone") {
    const success = await state.verify(channel, codes[channel]);
    if (success) {
      setCodes((previous) => ({ ...previous, [channel]: "" }));
      setSent((previous) => ({ ...previous, [channel]: false }));
    }
  }
  function change(channel: "email" | "phone", value: string) {
    if (channel === "email") setEmail(value); else setPhone(value);
    setSent((previous) => ({ ...previous, [channel]: false }));
    setCodes((previous) => ({ ...previous, [channel]: "" }));
  }
  return { ...state, email, phone, codes, sent, change, send, verify,
    setCode: (channel: "email" | "phone", code: string) => setCodes((previous) => ({ ...previous, [channel]: code })) };
}
