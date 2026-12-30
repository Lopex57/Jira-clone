"use client";
import { EditorContent, useEditor, useEditorState } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import clsx from "clsx";
import { Bold, Code, Heading2, Italic, List, ListOrdered, Quote, Strikethrough } from "lucide-react";
import { IconButton } from "@/components/ui/kit";

export function RichEditor({ value, onChange, label }: { value: string; onChange: (html: string) => void; label: string }) {
  const editor = useEditor({
    extensions: [StarterKit.configure({ link: { openOnClick: false } })],
    content: value,
    immediatelyRender: false,
    editorProps: { attributes: { class: "rich min-h-28 px-3 py-2 outline-none", "aria-label": label, role: "textbox", "aria-multiline": "true" } },
    onUpdate: ({ editor: e }) => onChange(e.isEmpty ? "" : e.getHTML()),
  });
  const active = useEditorState({ editor, selector: ({ editor: e }) => ["bold", "italic", "strike", "heading", "bulletList", "orderedList", "blockquote", "codeBlock"].filter((n) => e?.isActive(n)) }) ?? [];
  if (!editor) return <div className="h-40 rounded-md border" />;
  const c = () => editor.chain().focus();
  const tools = [
    ["bold", "Negrito", Bold, () => c().toggleBold().run()], ["italic", "Itálico", Italic, () => c().toggleItalic().run()], ["strike", "Riscado", Strikethrough, () => c().toggleStrike().run()], ["heading", "Subtítulo", Heading2, () => c().toggleHeading({ level: 2 }).run()],
    ["bulletList", "Lista", List, () => c().toggleBulletList().run()], ["orderedList", "Lista numerada", ListOrdered, () => c().toggleOrderedList().run()], ["blockquote", "Citação", Quote, () => c().toggleBlockquote().run()], ["codeBlock", "Código", Code, () => c().toggleCodeBlock().run()],
  ] as const;
  return (
    <div className="rounded-md border border-[#c9c3d1] focus-within:border-plum focus-within:ring-1 focus-within:ring-plum">
      <div className="flex flex-wrap gap-0.5 border-b p-1">{tools.map(([name, text, icon, run]) => <IconButton key={name} label={text} icon={icon} aria-pressed={active.includes(name)} className={clsx("h-7 w-7!", active.includes(name) && "bg-panel")} onClick={run} />)}</div>
      <EditorContent editor={editor} />
    </div>
  );
}
