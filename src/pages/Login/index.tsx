import { useState, type FormEvent, type KeyboardEvent } from "react";
import {
  AlertCircle,
  Eye,
  EyeOff,
  FileCheck2,
  Lock,
  Phone,
  RefreshCcw,
  Wallet,
} from "lucide-react";
import { signInService, type SignInRequest } from "../../services/auth";
import { useMutation } from "@tanstack/react-query";
import { queryClient } from "../../main";
import { useAuth } from "../../store/authStore";
import { useNavigate } from "react-router-dom";
import { isAxiosError } from "axios";
import { DotSpinner } from "ldrs/react";
import logoWhite from "../../assets/logo-l.png";
import logoColor from "../../assets/loginLogo.png";

const HIGHLIGHTS = [
  { icon: FileCheck2, text: "مراجعة الوثائق واعتماد الأقساط" },
  { icon: Wallet, text: "متابعة المدفوعات لحظة بلحظة" },
  { icon: RefreshCcw, text: "إدارة التجديدات والتعويضات" },
];

function loginError(error: unknown) {
  if (isAxiosError(error)) {
    if (!error.response)
      return "تعذر الاتصال بالخادم. تحقق من اتصال الإنترنت وحاول مرة أخرى.";
    const message = error.response.data?.message;
    if (typeof message === "string" && message.trim()) return message;
    if ([400, 401, 403, 404].includes(error.response.status))
      return "رقم الهاتف أو كلمة المرور غير صحيحة.";
  }
  return "حدث خطأ غير متوقع. حاول مرة أخرى.";
}

const input =
  "w-full h-12 pr-11 pl-4 rounded-xl border border-gray-200 bg-gray-50 text-gray-900 placeholder:text-gray-400 transition focus:bg-white focus:border-[#1c46a2] focus:ring-4 focus:ring-[#1c46a2]/10";

const Login = () => {
  const { setAuth } = useAuth();
  const navigate = useNavigate();

  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [capsLock, setCapsLock] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const { mutate: login, isPending } = useMutation({
    mutationFn: ({ password, identifier }: SignInRequest) =>
      signInService({ password, identifier, fcm: "test" }),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["validateToken"] });
      setAuth(data);
      navigate("/home");
    },
    onError: (err) => setError(loginError(err)),
  });

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (isPending) return;
    setError(null);
    login({ identifier: phone.trim(), password, fcm: "test" });
  };

  const onPasswordKey = (e: KeyboardEvent<HTMLInputElement>) =>
    setCapsLock(e.getModifierState("CapsLock"));

  return (
    <div
      dir="rtl"
      className="min-h-screen w-full flex bg-[#F5F7FB] text-right"
    >
      {/* Form */}
      <main className="w-full lg:w-[520px] shrink-0 flex flex-col bg-white">
        <div className="flex-1 flex flex-col justify-center px-6 sm:px-12 py-10">
          <img
            src={logoColor}
            alt="Insurify"
            className="lg:hidden w-40 h-auto mx-auto mb-8"
          />

          <div className="w-full max-w-sm mx-auto">
            <h1 className="text-3xl font-bold text-[#121E2C] m-0">
              مرحباً بك
            </h1>
            <p className="text-gray-500 mt-2 mb-8">
              سجّل الدخول إلى لوحة تحكم Insurify
            </p>

            {error && (
              <div
                role="alert"
                className="flex items-start gap-2 mb-5 p-3 rounded-xl bg-red-50 text-red-700 text-sm"
              >
                <AlertCircle size={18} className="shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={onSubmit} className="space-y-5" noValidate>
              <div>
                <label
                  htmlFor="login-phone"
                  className="block mb-2 text-sm font-medium text-gray-700"
                >
                  رقم الهاتف
                </label>
                <div className="relative">
                  <Phone
                    size={18}
                    aria-hidden
                    className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400"
                  />
                  <input
                    id="login-phone"
                    type="tel"
                    inputMode="tel"
                    autoComplete="username"
                    autoFocus
                    dir="ltr"
                    placeholder="01xxxxxxxxx"
                    value={phone}
                    onChange={(e) => {
                      setPhone(e.target.value);
                      setError(null);
                    }}
                    aria-invalid={!!error}
                    className={`${input} text-right placeholder:text-right`}
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="login-password"
                  className="block mb-2 text-sm font-medium text-gray-700"
                >
                  كلمة المرور
                </label>
                <div className="relative">
                  <Lock
                    size={18}
                    aria-hidden
                    className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400"
                  />
                  <input
                    id="login-password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      setError(null);
                    }}
                    onKeyUp={onPasswordKey}
                    onKeyDown={onPasswordKey}
                    onBlur={() => setCapsLock(false)}
                    aria-invalid={!!error}
                    aria-describedby={capsLock ? "caps-lock-hint" : undefined}
                    className={`${input} pl-12`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={
                      showPassword ? "إخفاء كلمة المرور" : "إظهار كلمة المرور"
                    }
                    aria-pressed={showPassword}
                    className="absolute left-2 top-1/2 -translate-y-1/2 p-2 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100"
                  >
                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
                {capsLock && (
                  <p
                    id="caps-lock-hint"
                    className="mt-2 mb-0 text-xs text-amber-700"
                  >
                    زر Caps Lock مفعّل
                  </p>
                )}
              </div>

              <button
                type="submit"
                disabled={isPending || !phone.trim() || !password}
                className="w-full h-12 flex items-center justify-center gap-2 rounded-xl text-white font-semibold bg-gradient-to-l from-[#1c46a2] to-[#31e5b7] shadow-lg shadow-[#1c46a2]/20 transition hover:brightness-105 disabled:opacity-60 disabled:cursor-not-allowed disabled:shadow-none focus:outline-none focus-visible:ring-4 focus-visible:ring-[#1c46a2]/30"
              >
                {isPending ? (
                  <>
                    <DotSpinner size="18" speed="0.9" color="#fff" />
                    جارٍ تسجيل الدخول…
                  </>
                ) : (
                  "تسجيل الدخول"
                )}
              </button>
            </form>
          </div>
        </div>

        <p className="text-center text-xs text-gray-400 py-5 m-0">
          © {new Date().getFullYear()} Insurify · Powered by BFI Insurance
          Brokerage
        </p>
      </main>

      {/* Brand panel (desktop) */}
      <aside
        aria-hidden
        className="hidden lg:flex flex-1 relative overflow-hidden items-center justify-center bg-gradient-to-br from-[#10225a] via-[#1c46a2] to-[#1f9c9a]"
      >
        {/* Soft shapes */}
        <span className="absolute -top-32 -left-32 w-[28rem] h-[28rem] rounded-full bg-[#31e5b7]/20 blur-3xl" />
        <span className="absolute -bottom-40 -right-24 w-[32rem] h-[32rem] rounded-full bg-white/10 blur-3xl" />

        <div className="relative max-w-md px-10 text-white">
          <img src={logoWhite} alt="" className="w-72 h-auto mb-10" />
          <p className="text-2xl font-bold leading-relaxed m-0">
            التأمين بلمسة واحدة
          </p>
          <p className="text-white/70 mt-2 mb-8">
            لوحة واحدة لإدارة وثائق التأمين من الطلب حتى الدفع والتجديد.
          </p>
          <ul className="space-y-4 m-0 p-0 list-none">
            {HIGHLIGHTS.map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-center gap-3">
                <span className="w-10 h-10 shrink-0 rounded-xl bg-white/10 ring-1 ring-white/20 flex items-center justify-center">
                  <Icon size={20} className="text-[#31e5b7]" />
                </span>
                <span className="text-white/90">{text}</span>
              </li>
            ))}
          </ul>
        </div>
      </aside>
    </div>
  );
};

export default Login;
