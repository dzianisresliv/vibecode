"use client";
// Блок «Двухфакторная защита» в профиле.
// Выключена: кнопка «Включить» → QR-код + поле для кода → «Подтвердить».
// Включена: статус «Включена», сколько резервных кодов осталось + поле для кода → «Выключить» или «Новые резервные коды».
// Резервные коды показываются один раз — сразу после включения или создания новых.

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { confirmTwoFactor, disableTwoFactor, regenerateRecoveryCodes, startTwoFactorSetup } from "@/app/actions/two-factor";
import { Toast } from "@/app/components/toast";

const inputClass =
  "w-40 rounded-lg border border-line-strong bg-surface px-3 py-2 text-center font-mono text-base tracking-widest sm:text-sm";
const primaryButton =
  "rounded-lg bg-primary px-4 py-2 text-sm font-medium text-on-primary hover:bg-primary-hover disabled:opacity-50";

export function TwoFactorPanel({ enabled, recoveryCodesLeft }: { enabled: boolean; recoveryCodesLeft: number }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition(); // pending = идёт запрос, кнопки неактивны
  const [setup, setSetup] = useState<{ qrSvg: string; secret: string } | null>(null);
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null); // текст toast после успеха
  const [recoveryCodes, setRecoveryCodes] = useState<string[] | null>(null); // показать один раз

  // «Включить»: просим у Laravel QR-код
  function start() {
    setError(null);
    startTransition(async () => {
      const result = await startTwoFactorSetup();
      if ("error" in result) setError(result.error);
      else setSetup(result);
    });
  }

  // «Подтвердить» / «Выключить» / «Новые резервные коды»: отправляем код из приложения.
  // Какая кнопка нажата — по её value (submitter)
  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const action = ((event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null)?.value;
    setError(null);
    startTransition(async () => {
      if (!enabled || action === "recovery") {
        const result = enabled ? await regenerateRecoveryCodes(code) : await confirmTwoFactor(code);
        if ("error" in result) {
          setError(result.error);
          return;
        }
        setRecoveryCodes(result.recoveryCodes);
        setDone(enabled ? "Новые резервные коды созданы. Старые больше не работают." : "Двухфакторная защита включена.");
      } else {
        const result = await disableTwoFactor(code);
        if ("error" in result) {
          setError(result.error);
          return;
        }
        setRecoveryCodes(null);
        setDone("Двухфакторная защита выключена.");
      }
      setSetup(null);
      setCode("");
      router.refresh(); // перечитать профиль с сервера — статус и число кодов сменятся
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

  // Резервные коды — один раз, с кнопкой «Скопировать»; «Я сохранил» прячет их
  const recoveryBlock = recoveryCodes && (
    <div role="region" aria-label="Резервные коды" className="flex flex-col gap-3 rounded-lg border border-line-strong p-4">
      <p className="text-sm font-medium">Резервные коды — сохрани их сейчас, второй раз они не покажутся</p>
      <p className="text-sm text-muted">
        Если телефона нет под рукой, при входе вместо кода из приложения введи один из этих кодов. Каждый код
        работает один раз.
      </p>
      <ul className="grid grid-cols-2 gap-2 font-mono text-sm sm:grid-cols-4">
        {recoveryCodes.map((c) => (
          <li key={c} className="rounded bg-accent px-2 py-1 text-center text-accent-fg">{c}</li>
        ))}
      </ul>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => navigator.clipboard.writeText(recoveryCodes.join("\n")).then(() => setDone("Коды скопированы."))}
          className="rounded-lg border border-line-strong px-4 py-2 text-sm font-medium hover:bg-accent"
        >
          Скопировать
        </button>
        <button type="button" onClick={() => setRecoveryCodes(null)} className={primaryButton}>
          Я сохранил коды
        </button>
      </div>
    </div>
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

      {recoveryBlock}

      {enabled && (
        <>
          <p className="text-sm">
            Резервных кодов осталось: <span className="font-semibold">{recoveryCodesLeft}</span> из 8.
            {recoveryCodesLeft <= 2 && " Создай новые, пока коды не закончились."}
          </p>
          <form onSubmit={submit} className="flex flex-wrap items-end gap-3">
            {codeField}
            <button
              type="submit"
              value="recovery"
              disabled={pending}
              className="rounded-lg border border-line-strong px-4 py-2 text-sm font-medium hover:bg-accent disabled:opacity-50"
            >
              Новые резервные коды
            </button>
            <button
              type="submit"
              value="disable"
              disabled={pending}
              className="rounded-lg border border-danger px-4 py-2 text-sm font-medium text-danger hover:bg-accent disabled:opacity-50"
            >
              {pending ? "Проверяем…" : "Выключить"}
            </button>
          </form>
        </>
      )}

      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
    </section>
  );
}
