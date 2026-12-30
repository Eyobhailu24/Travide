import { useState } from "react";
import { useProfile } from "../../profile/hooks/use-profile";

export function useChangePassword() {
  const state = useProfile();
  const [current, setCurrent] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [visible, setVisible] = useState(false);
  const mismatch = confirmation.length > 0 && password !== confirmation;
  const ready =
    current.length > 0 && password.length >= 10 && password === confirmation;
  return {
    ...state,
    current,
    setCurrent,
    password,
    setPassword,
    confirmation,
    setConfirmation,
    visible,
    setVisible,
    mismatch,
    ready,
    submit: () =>
      ready ? state.password(current, password) : Promise.resolve(false),
  };
}
