import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Phone, Shield, Headphones, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import SKLogo from "../components/layout/SKLogo";

// Custom SVG Illustration of Wall-Mounted Security Camera for Login Sidebar
function WallCameraIllustration() {
  return (
    <svg viewBox="0 0 200 200" fill="none" className="w-52 h-52 text-white drop-shadow-2xl opacity-90">
      <path d="M35 75h18v45H35z" fill="#94a3b8" />
      <path d="M53 85h38v22H53z" fill="#64748b" />
      <path d="M85 96L102 113h18l-18-17z" fill="#475569" />
      <circle cx="95" cy="96" r="14" fill="#cbd5e1" />
      <g transform="rotate(22 95 96)">
        <rect x="85" y="65" width="82" height="46" rx="8" fill="white" />
        <path d="M85 65h10v46H85z" fill="#cbd5e1" />
        <rect x="162" y="63" width="10" height="50" rx="3" fill="#334155" />
        <ellipse cx="167" cy="88" rx="2" ry="16" fill="#38bdf8" />
        <path d="M75 60l98 6v5L75 67z" fill="#e2e8f0" />
        <path d="M90 65L72 48" stroke="#cbd5e1" strokeWidth="4" strokeLinecap="round" />
        <circle cx="72" cy="48" r="4" fill="#64748b" />
      </g>
    </svg>
  );
}

// Custom SVG Mockup of CCTV Cameras & NVR for Registration Card
function CctvSystemIllustration() {
  return (
    <svg viewBox="0 0 200 120" className="w-36 h-22 text-slate-700 drop-shadow-md">
      <rect x="15" y="80" width="150" height="24" rx="4" fill="#1e293b" />
      <circle cx="28" cy="92" r="3.5" fill="#10b981" />
      <circle cx="38" cy="92" r="3.5" fill="#3b82f6" />
      <rect x="115" y="88" width="38" height="8" rx="2" fill="#0f172a" />
      <line x1="52" y1="88" x2="52" y2="96" stroke="#475569" strokeWidth="2" />
      <line x1="57" y1="88" x2="57" y2="96" stroke="#475569" strokeWidth="2" />
      <line x1="62" y1="88" x2="62" y2="96" stroke="#475569" strokeWidth="2" />
      <line x1="67" y1="88" x2="67" y2="96" stroke="#475569" strokeWidth="2" />

      <g transform="translate(25, 22)">
        <path d="M10 25h50l-4-8H14z" fill="#cbd5e1" />
        <path d="M14 25a21 21 0 0 0 42 0z" fill="#1e293b" fillOpacity="0.8" />
        <circle cx="35" cy="31" r="8" fill="black" />
        <circle cx="37" cy="29" r="2.5" fill="#38bdf8" />
      </g>

      <g transform="translate(108, 12)">
        <path d="M45 42L32 28h8z" fill="#94a3b8" />
        <rect x="12" y="16" width="40" height="22" rx="3" transform="rotate(-15 12 16)" fill="white" stroke="#cbd5e1" strokeWidth="1" />
        <path d="M8 12l42-11l2 4L8 18z" fill="#cbd5e1" />
        <rect x="10" y="20" width="5" height="21" transform="rotate(-15 10 20)" fill="#334155" />
      </g>
    </svg>
  );
}

export default function Login() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const redirectTarget = searchParams.get("redirect");
  const [isRegister, setIsRegister] = useState(false);
  const [mobile, setMobile] = useState("");
  const [rememberMe, setRememberMe] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const handleMobileAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");

    const cleanMobile = mobile.replace(/\D/g, "");
    if (cleanMobile.length !== 10) {
      setErrorMsg("Please enter a valid 10-digit mobile number");
      return;
    }

    setIsLoading(true);
    const apiUrl = import.meta.env.VITE_API_URL || "https://13.210.104.45.sslip.io";

    try {
      const response = await fetch(`${apiUrl}/api/auth/customer-mobile-auth`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phone: cleanMobile,
          mode: isRegister ? "register" : "login",
        }),
      });
      const data = await response.json();

      if (data.success && data.data) {
        const userRole = data.data.role || "CUSTOMER";
        localStorage.setItem("user_token", data.data.token);
        localStorage.setItem("user_role", userRole);
        localStorage.setItem("user_name", data.data.name || `Customer ${cleanMobile.slice(-4)}`);
        localStorage.setItem("user_email", data.data.email || "");
        localStorage.setItem("user_phone", data.data.phone || cleanMobile);
        localStorage.setItem("user_address", data.data.address || "");
        localStorage.setItem("user_amc_plan", data.data.amcPlan || "Gold AMC Plan");
        localStorage.setItem("user_amc_expires", data.data.amcExpires || "May 20, 2026");

        if (userRole === "ADMIN") {
          window.location.href = "https://customer-website-j1qd.vercel.app/admin";
        } else if (userRole === "TECHNICIAN") {
          window.location.href = "https://customer-website-j1qd.vercel.app/technician";
        } else {
          window.dispatchEvent(new Event("storage"));
          if (redirectTarget) {
            let dest = redirectTarget;
            if (dest === "cart" || dest === "/cart") {
              dest = "/cart?checkout=true";
            } else if (!dest.startsWith("/")) {
              dest = `/${dest}`;
            }
            navigate(dest);
          } else {
            navigate("/dashboard");
          }
        }
      } else {
        setErrorMsg(data.message || "Authentication failed");
      }
    } catch {
      setErrorMsg("Failed to connect to the authentication server. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col font-sans">
      {isRegister ? (
        // ==================== MOBILE-ONLY REGISTRATION SCREEN ====================
        <div className="flex-grow flex items-center justify-center py-10 px-4">
          <div className="w-full max-w-md bg-white border border-slate-100 rounded-3xl shadow-xl p-6 sm:p-10 space-y-6">
            <div className="flex justify-start">
              <SKLogo variant="iconOnly" theme="original" iconClassName="h-16 w-auto" />
            </div>

            <div className="flex items-center justify-between gap-4 pt-1 pb-2 border-b border-slate-100/60">
              <div className="text-left space-y-1">
                <h2 className="text-2xl font-extrabold text-[#0f2942]">Create Your Account</h2>
                <p className="text-xs text-slate-500 font-medium">
                  Enter your 10-digit mobile number to register.
                </p>
              </div>
              <div className="hidden sm:block shrink-0">
                <CctvSystemIllustration />
              </div>
            </div>

            {errorMsg && (
              <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-600 text-xs font-semibold text-center">
                {errorMsg}
              </div>
            )}

            <form className="space-y-4 pt-1" onSubmit={handleMobileAuthSubmit}>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                  Mobile Number <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <Phone className="absolute left-3.5 top-3.5 h-5 w-5 text-slate-400" />
                  <Input
                    type="tel"
                    inputMode="numeric"
                    maxLength={10}
                    value={mobile}
                    onChange={(e) => setMobile(e.target.value.replace(/\D/g, ""))}
                    placeholder="10-digit Mobile Number"
                    className="pl-11 h-12 bg-white border-slate-200 rounded-xl text-slate-800 placeholder-slate-400 focus-visible:ring-red-500 focus-visible:border-red-500 text-sm font-medium"
                    required
                  />
                </div>
              </div>

              <Button
                type="submit"
                disabled={isLoading}
                className="w-full h-12 bg-[#ff3b30] hover:bg-red-700 text-white font-bold rounded-xl shadow-md shadow-red-500/10 transition-all cursor-pointer"
              >
                {isLoading ? "Creating Account..." : "Register"}
              </Button>
            </form>

            <div className="pt-2 border-t border-slate-100/60 text-center text-xs">
              <p className="font-semibold text-slate-500">
                Already have an account?{" "}
                <button
                  type="button"
                  onClick={() => {
                    setIsRegister(false);
                    setErrorMsg("");
                  }}
                  className="text-[#ff3b30] hover:underline font-bold cursor-pointer"
                >
                  Login
                </button>
              </p>
            </div>
          </div>
        </div>
      ) : (
        // ==================== MOBILE-ONLY LOGIN SCREEN ====================
        <div className="flex-grow flex flex-col md:flex-row">
          {/* Left Sidebar (Desktop Only) */}
          <div className="hidden md:flex md:w-5/12 bg-[#0b0f19] flex-col justify-between p-12 relative overflow-hidden">
            <div
              className="absolute inset-0 opacity-20 pointer-events-none"
              style={{
                backgroundImage: `radial-gradient(rgba(255, 255, 255, 0.15) 1.5px, transparent 1.5px)`,
                backgroundSize: "24px 24px",
              }}
            />
            <div
              className="absolute bottom-0 left-0 right-0 h-[48%] bg-cover bg-bottom opacity-50 mix-blend-lighten pointer-events-none scale-105"
              style={{
                backgroundImage: `url('https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=800&q=80')`,
              }}
            />
            <div className="absolute inset-0 bg-gradient-to-b from-[#0b0f19] via-[#0b0f19]/80 to-[#0b0f19]/40 pointer-events-none" />

            <div className="relative z-10 flex flex-col justify-between h-full">
              <div className="flex justify-start text-white">
                <SKLogo variant="iconOnly" theme="light" iconClassName="h-15 w-auto" />
              </div>
              <div className="flex justify-center items-center my-auto py-8">
                <WallCameraIllustration />
              </div>
              <div className="mt-auto pt-6 text-slate-400 text-xs font-semibold font-sans tracking-wide">
                <span>© 2026 SK Technology • Active Shield Security</span>
              </div>
            </div>
          </div>

          {/* Right Main Content */}
          <div className="flex-1 flex flex-col justify-between">
            <div className="flex-grow flex items-center justify-center py-14 px-4 sm:px-6">
              <div className="w-full max-w-md bg-white border border-slate-100/80 rounded-3xl shadow-xl p-8 sm:p-10 space-y-6">
                <div className="flex justify-start">
                  <SKLogo variant="iconOnly" theme="original" iconClassName="h-18 w-auto" />
                </div>

                <div className="text-left space-y-1">
                  <h2 className="text-2xl font-extrabold text-[#0f2942]">Welcome Back!</h2>
                  <p className="text-xs text-slate-500 font-semibold">
                    Login using your 10-digit mobile number.
                  </p>
                </div>

                {errorMsg && (
                  <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-600 text-xs font-semibold text-center">
                    {errorMsg}
                  </div>
                )}

                <form className="space-y-4 pt-1" onSubmit={handleMobileAuthSubmit}>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                      Mobile Number <span className="text-red-500">*</span>
                    </label>
                    <div className="relative">
                      <Phone className="absolute left-3.5 top-3.5 h-5 w-5 text-slate-400" />
                      <Input
                        type="tel"
                        inputMode="numeric"
                        maxLength={10}
                        value={mobile}
                        onChange={(e) => setMobile(e.target.value.replace(/\D/g, ""))}
                        placeholder="10-digit Mobile Number"
                        className="pl-11 h-12 bg-white border-slate-200 rounded-xl text-slate-800 placeholder-slate-400 focus-visible:ring-red-500 focus-visible:border-red-500 text-sm font-medium"
                        required
                      />
                    </div>
                  </div>

                  <div className="flex items-center text-xs pt-1">
                    <div className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        id="rememberMe"
                        checked={rememberMe}
                        onChange={(e) => setRememberMe(e.target.checked)}
                        className="h-4 w-4 rounded border-slate-300 text-[#ff3b30] focus:ring-red-500 cursor-pointer"
                      />
                      <label htmlFor="rememberMe" className="text-slate-500 font-semibold select-none cursor-pointer">
                        Remember Me
                      </label>
                    </div>
                  </div>

                  <Button
                    type="submit"
                    disabled={isLoading}
                    className="w-full h-12 bg-[#ff3b30] hover:bg-red-700 text-white font-bold rounded-xl shadow-md shadow-red-500/10 transition-all cursor-pointer"
                  >
                    {isLoading ? "Logging in..." : "Login"}
                  </Button>
                </form>

                <div className="flex flex-col items-center gap-2 pt-2 border-t border-slate-100/60 text-xs">
                  <p className="font-semibold text-slate-500">
                    Don't have an account?{" "}
                    <button
                      type="button"
                      onClick={() => {
                        setIsRegister(true);
                        setErrorMsg("");
                      }}
                      className="text-[#ff3b30] hover:underline font-bold cursor-pointer"
                    >
                      Register Now
                    </button>
                  </p>
                </div>
              </div>
            </div>

            {/* Bottom Trust Badges */}
            <div className="w-full bg-[#f8fafc] border-t border-slate-200/50 py-6 px-6 sm:px-12 mt-auto">
              <div className="max-w-xl md:max-w-2xl lg:max-w-3xl mx-auto grid grid-cols-3 gap-2 sm:gap-6 text-center">
                <div className="flex flex-col items-center gap-2 sm:gap-3.5">
                  <div className="p-2 sm:p-3 bg-red-50 text-red-500 rounded-full shrink-0 shadow-sm">
                    <Shield className="h-4 w-4 sm:h-5 sm:w-5" />
                  </div>
                  <div>
                    <h4 className="text-[9px] sm:text-xs font-bold text-slate-900 uppercase tracking-wide leading-none">
                      Secure & Reliable
                    </h4>
                    <p className="hidden sm:block text-[10.5px] text-slate-500 font-semibold mt-1">
                      Your data is safe with us
                    </p>
                  </div>
                </div>
                <div className="flex flex-col items-center gap-2 sm:gap-3.5">
                  <div className="p-2 sm:p-3 bg-red-50 text-red-500 rounded-full shrink-0 shadow-sm">
                    <Headphones className="h-4 w-4 sm:h-5 sm:w-5" />
                  </div>
                  <div>
                    <h4 className="text-[9px] sm:text-xs font-bold text-slate-900 uppercase tracking-wide leading-none">
                      24/7 Support
                    </h4>
                    <p className="hidden sm:block text-[10.5px] text-slate-500 font-semibold mt-1">
                      We're always here to help you
                    </p>
                  </div>
                </div>
                <div className="flex flex-col items-center gap-2 sm:gap-3.5">
                  <div className="p-2 sm:p-3 bg-red-50 text-red-500 rounded-full shrink-0 shadow-sm">
                    <Users className="h-4 w-4 sm:h-5 sm:w-5" />
                  </div>
                  <div>
                    <h4 className="text-[9px] sm:text-xs font-bold text-slate-900 uppercase tracking-wide leading-none">
                      Trusted by 5000+
                    </h4>
                    <p className="hidden sm:block text-[10.5px] text-slate-500 font-semibold mt-1">
                      Customers across India
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
