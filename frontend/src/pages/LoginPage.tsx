import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAppStore } from "../store/useAppStore";

const DEMO_BANKS = [
  { email: "sassoon@hemorelay.in", bankId: "bank_sassoon_pune", bankName: "Sassoon General Hospital Pune" },
  { email: "jankalyan@hemorelay.in", bankId: "bank_jankalyan_pune", bankName: "Jankalyan Blood Centre Pune" },
  { email: "kem@hemorelay.in", bankId: "bank_kem_parel_mumbai", bankName: "KEM Hospital Blood Bank Mumbai" },
];

export default function LoginPage() {
  const [email, setEmail] = useState(DEMO_BANKS[0].email);
  const [password, setPassword] = useState("HemoRelay@2026");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const setSession = useAppStore((s) => s.setSession);
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const region = import.meta.env.VITE_AWS_REGION || "ap-south-1";
      const clientId = import.meta.env.VITE_COGNITO_CLIENT_ID;
      if (!clientId) {
        throw new Error("Missing VITE_COGNITO_CLIENT_ID in frontend/.env");
      }

      const resp = await fetch(`https://cognito-idp.${region}.amazonaws.com/`, {
        method: "POST",
        headers: {
          "Content-Type": "application/x-amz-json-1.1",
          "X-Amz-Target": "AWSCognitoIdentityProviderService.InitiateAuth",
        },
        body: JSON.stringify({
          AuthFlow: "USER_PASSWORD_AUTH",
          ClientId: clientId,
          AuthParameters: { USERNAME: email.trim(), PASSWORD: password },
        }),
      });

      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.message || "Cognito login failed");
      }

      const idToken = data.AuthenticationResult?.IdToken;
      if (!idToken) {
        throw new Error("No IdToken returned by Cognito");
      }

      const selected = DEMO_BANKS.find((b) => b.email === email.trim());
      setSession(idToken, selected?.bankId || email.trim(), selected?.bankName || email.trim());
      navigate("/match");
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-6">
      <form onSubmit={handleSubmit} className="w-full max-w-md bg-white rounded-xl shadow p-6 space-y-4">
        <h1 className="text-2xl font-bold text-rose-700">HemoRelay Bank Sign-In</h1>
        <p className="text-sm text-slate-600">Quick-fill a verified demo blood bank or enter your Cognito credentials.</p>

        <div className="flex flex-wrap gap-2">
          {DEMO_BANKS.map((b) => (
            <button
              key={b.bankId}
              type="button"
              onClick={() => {
                setEmail(b.email);
                setPassword("HemoRelay@2026");
              }}
              className="text-xs bg-slate-100 hover:bg-rose-50 border px-2.5 py-1.5 rounded-lg"
            >
              {b.bankName.split(" ")[0]}
            </button>
          ))}
        </div>

        <div>
          <label className="block text-sm font-medium mb-1">Bank Email</label>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full border rounded-lg px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="block text-sm font-medium mb-1">Password</label>
          <input
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full border rounded-lg px-3 py-2 text-sm"
          />
        </div>
        {error && <div className="text-xs text-rose-600 bg-rose-50 p-2 rounded">{error}</div>}
        <button
          type="submit"
          disabled={loading}
          className="w-full bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white font-medium py-2 rounded-lg"
        >
          {loading ? "Signing in..." : "Sign In with Cognito"}
        </button>
      </form>
    </div>
  );
}
