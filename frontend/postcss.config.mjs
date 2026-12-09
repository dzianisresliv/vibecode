// Tailwind CSS через PostCSS — так стили собирают оба сборщика Next.js:
// Turbopack (npm run dev на компьютере) и webpack (next dev --webpack в Docker-контейнере)
const config = {
  plugins: {
    "@tailwindcss/postcss": {},
  },
};

export default config;
