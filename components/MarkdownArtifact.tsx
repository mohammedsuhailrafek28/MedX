import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

export function MarkdownArtifact({ content }: { content: string }) {
  return (
    <div className="max-w-none overflow-x-auto break-words text-sm leading-7 text-white/75 [&_*+*]:mt-4 [&_a]:text-med-mint [&_h1]:text-3xl [&_h1]:font-black [&_h2]:text-2xl [&_h2]:font-black [&_h3]:text-xl [&_h3]:font-black [&_li]:ml-5 [&_li]:list-disc [&_table]:min-w-[640px] [&_table]:border-collapse [&_td]:border [&_td]:border-white/10 [&_td]:p-3 [&_th]:border [&_th]:border-white/10 [&_th]:p-3 [&_th]:text-left">
      <ReactMarkdown remarkPlugins={[remarkGfm]} skipHtml>
        {content}
      </ReactMarkdown>
    </div>
  );
}
