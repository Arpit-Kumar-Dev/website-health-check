import { useEffect, useRef } from "react";
import {
  Bold, Italic, Underline, Strikethrough, Code2, List, ListOrdered,
  AlignLeft, AlignCenter, AlignRight, AlignJustify, Highlighter,
  Link2, Unlink, Image as ImageIcon, Undo2, Redo2,
} from "lucide-react";

function run(cmd, value = null) {
  document.execCommand(cmd, false, value);
}

export default function RichTextEditor({ value = "", onChange, placeholder = "Start writing…" }) {
  const ref = useRef(null);
  const seeded = useRef(false);

  useEffect(() => {
    if (!ref.current || seeded.current) return;
    ref.current.innerHTML = value || "";
    seeded.current = true;
  }, [value]);

  useEffect(() => {
    if (!ref.current || document.activeElement === ref.current) return;
    if ((value || "") !== ref.current.innerHTML) ref.current.innerHTML = value || "";
  }, [value]);

  function emit() {
    onChange?.(ref.current?.innerHTML || "");
  }

  function insertLink() {
    const url = window.prompt("Enter link URL");
    if (url) run("createLink", url);
    emit();
  }

  function insertImage() {
    const url = window.prompt("Enter image URL");
    if (url) run("insertImage", url);
    emit();
  }

  return (
    <div className="rte">
      <div className="rte-toolbar" role="toolbar">
        <button type="button" title="Bold" onClick={() => { run("bold"); emit(); }}><Bold size={14} /></button>
        <button type="button" title="Italic" onClick={() => { run("italic"); emit(); }}><Italic size={14} /></button>
        <button type="button" title="Underline" onClick={() => { run("underline"); emit(); }}><Underline size={14} /></button>
        <button type="button" title="Strikethrough" onClick={() => { run("strikeThrough"); emit(); }}><Strikethrough size={14} /></button>
        <span className="rte-sep" />
        <button type="button" title="Code" onClick={() => { run("formatBlock", "pre"); emit(); }}><Code2 size={14} /></button>
        <select className="rte-select" defaultValue="p" onChange={(e) => { run("formatBlock", e.target.value); emit(); }} title="Text style">
          <option value="p">Normal</option>
          <option value="h1">Heading 1</option>
          <option value="h2">Heading 2</option>
          <option value="h3">Heading 3</option>
          <option value="blockquote">Quote</option>
        </select>
        <select className="rte-select" defaultValue="3" onChange={(e) => { run("fontSize", e.target.value); emit(); }} title="Font size">
          <option value="2">14</option>
          <option value="3">16</option>
          <option value="4">18</option>
          <option value="5">24</option>
        </select>
        <span className="rte-sep" />
        <button type="button" title="Bulleted list" onClick={() => { run("insertUnorderedList"); emit(); }}><List size={14} /></button>
        <button type="button" title="Numbered list" onClick={() => { run("insertOrderedList"); emit(); }}><ListOrdered size={14} /></button>
        <span className="rte-sep" />
        <button type="button" title="Align left" onClick={() => { run("justifyLeft"); emit(); }}><AlignLeft size={14} /></button>
        <button type="button" title="Align center" onClick={() => { run("justifyCenter"); emit(); }}><AlignCenter size={14} /></button>
        <button type="button" title="Align right" onClick={() => { run("justifyRight"); emit(); }}><AlignRight size={14} /></button>
        <button type="button" title="Justify" onClick={() => { run("justifyFull"); emit(); }}><AlignJustify size={14} /></button>
        <span className="rte-sep" />
        <button type="button" title="Highlight" onClick={() => { run("hiliteColor", "#ffeb3b"); emit(); }}><Highlighter size={14} /></button>
        <button type="button" title="Link" onClick={insertLink}><Link2 size={14} /></button>
        <button type="button" title="Unlink" onClick={() => { run("unlink"); emit(); }}><Unlink size={14} /></button>
        <button type="button" title="Image" onClick={insertImage}><ImageIcon size={14} /></button>
        <span className="rte-sep" />
        <button type="button" title="Undo" onClick={() => { run("undo"); emit(); }}><Undo2 size={14} /></button>
        <button type="button" title="Redo" onClick={() => { run("redo"); emit(); }}><Redo2 size={14} /></button>
      </div>
      <div
        ref={ref}
        className={`rte-body ${!(value || "").replace(/<[^>]+>/g, "").trim() ? "is-empty" : ""}`}
        contentEditable
        suppressContentEditableWarning
        data-placeholder={placeholder}
        onInput={emit}
        onBlur={emit}
      />
    </div>
  );
}
