import { useEffect, useState } from "react";
import { useProfile } from "../../profile/hooks/use-profile";

export function usePersonalDetails() {
  const state = useProfile();
  const [name, setName] = useState("");
  useEffect(() => { if (state.profile) setName(state.profile.display_name); }, [state.profile]);
  return {
    ...state, name, setName,
    saveDetails: () => state.profile ? state.save(name.trim(), state.profile.locale) : Promise.resolve(false),
  };
}
