import { LoginForm } from "./login-form";

// Страница входа: http://localhost:3000/login
export default function LoginPage() {
  return (
    <main id="content" tabIndex={-1} className="flex flex-1 items-center justify-center p-8">
      <div className="w-full max-w-sm rounded-lg border border-line bg-surface p-6">
        <h1 className="mb-6 text-2xl font-semibold">Вход</h1>
        <LoginForm />
      </div>
    </main>
  );
}
