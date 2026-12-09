import ReactMarkdown, { type Components } from "react-markdown";

// Документация инструмента в Markdown → заголовки, списки, ссылки, код.
// Безопасность (текст пишут пользователи):
// - skipHtml — HTML внутри текста (<script>, <img onerror>) выбрасывается, а не выполняется;
// - ссылки — только http и https: javascript: и прочее превращаются в пустую ссылку;
// - картинки не показываем (unwrapDisallowed оставит подпись): чужая картинка могла бы следить за читателем.

function onlyHttp(url: string): string {
  return /^https?:\/\//i.test(url) ? url : "";
}

// Стили элементов — цветами темы (globals.css); заголовки на ступень ниже h2 страницы
const components: Components = {
  h1: ({ children }) => <h3 className="mt-3 text-base font-semibold">{children}</h3>,
  h2: ({ children }) => <h3 className="mt-3 text-base font-semibold">{children}</h3>,
  h3: ({ children }) => <h4 className="mt-2 text-sm font-semibold">{children}</h4>,
  h4: ({ children }) => <h4 className="mt-2 text-sm font-semibold">{children}</h4>,
  h5: ({ children }) => <h4 className="mt-2 text-sm font-semibold">{children}</h4>,
  h6: ({ children }) => <h4 className="mt-2 text-sm font-semibold">{children}</h4>,
  p: ({ children }) => <p className="break-words">{children}</p>,
  ul: ({ children }) => <ul className="list-disc pl-5">{children}</ul>,
  ol: ({ children }) => <ol className="list-decimal pl-5">{children}</ol>,
  blockquote: ({ children }) => <blockquote className="border-l-2 border-line-strong pl-3 text-muted">{children}</blockquote>,
  code: ({ children }) => <code className="rounded bg-accent px-1 font-mono text-accent-fg">{children}</code>,
  pre: ({ children }) => (
    <pre className="overflow-x-auto rounded-lg bg-accent p-3 font-mono text-xs text-accent-fg [&>code]:bg-transparent [&>code]:p-0">
      {children}
    </pre>
  ),
  a: ({ href, children }) =>
    href ? (
      <a href={href} target="_blank" rel="noopener noreferrer" className="font-medium text-primary hover:underline">
        {children}
        <span className="sr-only"> (в новой вкладке)</span>
      </a>
    ) : (
      <span>{children}</span>
    ),
  hr: () => <hr className="border-line" />,
};

export function Markdown({ text }: { text: string }) {
  return (
    <div className="flex flex-col gap-2 text-sm">
      <ReactMarkdown
        skipHtml
        disallowedElements={["img"]}
        unwrapDisallowed
        urlTransform={onlyHttp}
        components={components}
      >
        {text}
      </ReactMarkdown>
    </div>
  );
}
