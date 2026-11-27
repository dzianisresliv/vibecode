"use client";
// Блок «Двухфакторная защита» в профиле.
// Выключена: кнопка «Включить» → QR-код + поле для кода → «Подтвердить».
// Включена: статус «Включена» + поле для кода → «Выключить».

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { confirmTwoFactor, disableTwoFactor, startTwoFactorSetup } from "@/app/actions/two-factor";
import { Toast } from "@/app/components/toast";

const inputClass =
  "w-40 rounded-lg border border-line-strong bg-surface px-3 py-2 text-center font-mono text-base tracking-widest sm:text-sm";
const primaryButton =
  "rounded-lg bg-primary px-4 py-2 text-sm font-medium text-on-primary hover:bg-primary-hover disabled:opacity-50";

export function TwoFactorPanel({ enabled }: { enabled: boolean }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition(); // pending = идёт запрос, кнопки неактивны
  const [setup, setSetup] = useState<{ qrSvg: string; secret: string } | null>(null);
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null); // текст toast после успеха

  // «Включить»: просим у Laravel QR-код
  function start() {
    setError(null);
    startTransition(async () => {
      const result = await startTwoFactorSetup();
      if ("error" in result) setError(result.error);
      else setSetup(result);
    });
  }

  // «Подтвердить» / «Выключить»: отправляем код из приложения
  function submit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    startTransition(async () => {
      const result = enabled ? await disableTwoFactor(code) : await confirmTwoFactor(code);
      if ("error" in result) {
        setError(result.error);
        return;
      }
      setSetup(null);
      setCode("");
      setDone(enabled ? "Двухфакторная защита выключена." : "Двухфакторная защита включена.");
      router.refresh(); // перечитать профиль с сервера — статус сменится
    });
  }

  const codeField = (
    <label className="flex flex-col gap-1">
      <span className="text-sm font-medium">Код из приложения</span>
      <input
        value={code}
        onChange={(e) => setCode(e.target.value)}
        inputMode="numeric"           // на телефоне — цифровая клавиатура
        autoComplete="one-time-code"  // телефон может подставить код сам
        maxLength={7}
        placeholder="123456"
        required
        className={inputClass}
      />
    </label>
  );

  return (
    <section aria-labelledby="two-factor-title" className="flex flex-col gap-4 rounded-xl border border-line bg-surface p-6">
      {done && <Toast key={done} message={done} />}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="two-factor-title" className="text-lg font-semibold">Двухфакторная защита</h2>
        <span
          className={`rounded-full px-2 py-0.5 text-xs font-medium ${
            enabled ? "bg-success-bg text-success-fg" : "bg-accent text-accent-fg"
          }`}
        >
          {enabled ? "Включена" : "Выключена"}
        </span>
      </div>

      <p className="text-sm text-muted">
        {enabled
          ? "При входе после пароля нужен код из Google Authenticator. Чтобы выключить защиту, введи текущий код."
          : "Кроме пароля при входе нужен будет 6-значный код из приложения Google Authenticator на телефоне."}
      </p>

      {!enabled && !setup && (
        <button type="button" onClick={start} disabled={pending} className={`self-start ${primaryButton}`}>
          {pending ? "Готовим QR-код…" : "Включить"}
        </button>
      )}

      {!enabled && setup && (
        <ol className="flex list-decimal flex-col gap-4 pl-5 text-sm">
          <li>Установи Google Authenticator на телефон (App Store или Google Play).</li>
          {/* flex — на внутреннем div: у самого <li> flex убрал бы номер пункта */}
          <li>
            <div className="flex flex-col gap-3">
            В приложении нажми «+» → «Сканировать QR-код» и наведи камеру:
            {/* SVG рисует наш Laravel. Показываем через <img>: так браузер не выполнит скрипты
                внутри картинки, даже если бы они там оказались. Белый фон — камера читает QR и в тёмной теме */}
            {/* eslint-disable-next-line @next/next/no-img-element -- data:-картинка, оптимизатор Next не нужен */}
            <img
              src={`data:image/svg+xml;base64,${btoa(setup.qrSvg)}`}
              alt="QR-код для Google Authenticator"
              width={200}
              height={200}
              className="w-fit rounded-lg bg-white p-2"
            />
            <span className="text-muted">
              Не сканируется? Выбери «Ввести ключ» и введи:{" "}
              <code className="break-all rounded bg-accent px-1 font-mono text-accent-fg">{setup.secret}</code>
            </span>
            </div>
          </li>
          <li>
            <form onSubmit={submit} className="flex flex-wrap items-end gap-3">
              {codeField}
              <button type="submit" disabled={pending} className={primaryButton}>
                {pending ? "Проверяем…" : "Подтвердить"}
              </button>
            </form>
          </li>
        </ol>
      )}

      {enabled && (
        <form onSubmit={submit} className="flex flex-wrap items-end gap-3">
          {codeField}
          <button
            type="submit"
            disabled={pending}
            className="rounded-lg border border-danger px-4 py-2 text-sm font-medium text-danger hover:bg-accent disabled:opacity-50"
          >
            {pending ? "Проверяем…" : "Выключить"}
          </button>
        </form>
      )}

      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
    </section>
  );
}
