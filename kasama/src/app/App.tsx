import { useEffect, useState } from "react";
import { Onboarding, type OnboardingResult } from "./screens/onboarding";
import { Home } from "./screens/home";
import { MatchDetail } from "./screens/match";
import { Chat, Connections } from "./screens/connections";
import { ProfileScreen } from "./screens/profile";
import type { Connection, NearbyMatch, Profile } from "../lib/types";
import * as api from "../lib/api";

type View = "onboarding" | "home" | "connections" | "chat" | "profile";

/**
 * State machine: ghost → (GoVisible) → visible → matches → match_detail
 *                → Connect → pending → chat; LeaveSilently → ghost.
 */
export default function App() {
  const [view, setView] = useState<View>("onboarding");
  const [profile, setProfile] = useState<Profile | null>(null);
  const [visible, setVisible] = useState(false);
  const [pulse, setPulse] = useState(false);
  const [match, setMatch] = useState<NearbyMatch | null>(null);
  const [activeConn, setActiveConn] = useState<Connection | null>(null);

  useEffect(() => {
    const open = () => setView("profile");
    window.addEventListener("kasama:profile", open);
    return () => window.removeEventListener("kasama:profile", open);
  }, []);

  const finishOnboarding = async (r: OnboardingResult) => {
    const p = await api.createAnon();
    const merged = { ...p, ...r };
    await api.saveProfile(merged);
    setProfile(merged);
    setView("home");
  };

  if (view === "onboarding" || !profile) {
    return (
      <Shell>
        <Onboarding onDone={finishOnboarding} />
      </Shell>
    );
  }

  return (
    <Shell>
      {view === "home" && (
        <Home
          visible={visible}
          setVisible={(v) => {
            if (v) {
              setPulse(true);
            }
            setVisible(v);
          }}
          onOpenMatch={setMatch}
          pulse={pulse}
          onPulseDone={() => setPulse(false)}
        />
      )}

      {view === "connections" && (
        <Connections
          onBack={() => setView("home")}
          onOpen={(c) => {
            setActiveConn(c);
            setView("chat");
          }}
        />
      )}

      {view === "chat" && activeConn && (
        <Chat
          connection={activeConn}
          archived={!visible}
          onBack={() => setView("connections")}
        />
      )}

      {view === "profile" && (
        <ProfileScreen profile={profile} onChange={setProfile} onBack={() => setView("home")} />
      )}

      {match && (
        <MatchDetail
          match={match}
          onClose={() => setMatch(null)}
          onConnected={() => setView("connections")}
        />
      )}
    </Shell>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="phone">
      <div className="grain" />
      <div className="vignette" />
      {children}
    </div>
  );
}
