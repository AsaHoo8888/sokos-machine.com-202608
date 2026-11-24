"use client";

import type { JSONFieldClientComponent } from "payload";
import { FieldError, FieldLabel, useField } from "@payloadcms/ui";
import { parseParameterPaste, pasteParameterCells } from "../../lib/parameter-table.ts";
import "./parameter-table.css";

export const ParameterTableField: JSONFieldClientComponent = ({ field, path, readOnly, validate }) => {
  const { value, setValue, showError, errorMessage, disabled } = useField<string[][]>({
    path,
    validate: (input, options) => validate ? validate(input, { ...options, type: "json", name: field.name, required: field.required }) : true,
  });
  const table = Array.isArray(value) && value.length ? value : [["", ""]];
  const width = Math.max(2, ...table.map((row) => row.length));
  const locked = Boolean(readOnly || disabled);

  return (
    <div className="field-type parameter-table">
      <FieldLabel label={field.label} path={path} required={field.required} />
      <FieldError path={path} showError={showError} message={errorMessage} />
      <p>直接编辑单元格；从 Excel 复制后，在起始单元格粘贴，自动扩展行列。删除行列后需保存才会生效。</p>
      <div className="parameter-table__scroll">
        <table>
          <thead><tr><th scope="col">行 / 列</th>
            {Array.from({ length: width }, (_, column) => (
              <th scope="col" key={column}>
                {column + 1}
                <button type="button" disabled={locked} aria-label={`在第 ${column + 1} 列后插入列`}
                  onClick={() => setValue(table.map((row) => { const next = Array.from({ length: width }, (_, i) => row[i] ?? ""); next.splice(column + 1, 0, ""); return next; }))}>＋</button>
                <button type="button" disabled={locked || width <= 2} aria-label={`删除第 ${column + 1} 列`}
                  onClick={() => setValue(table.map((row) => Array.from({ length: width }, (_, i) => row[i] ?? "").filter((_, i) => i !== column)))}>删除</button>
              </th>
            ))}
          </tr></thead>
          <tbody>{table.map((row, rowIndex) => (
            <tr key={rowIndex}>
              <th scope="row">{rowIndex + 1}
                <button type="button" disabled={locked} aria-label={`在第 ${rowIndex + 1} 行后插入行`}
                  onClick={() => { const next = [...table]; next.splice(rowIndex + 1, 0, Array(width).fill("")); setValue(next); }}>＋</button>
                <button type="button" disabled={locked || table.length <= 1} aria-label={`删除第 ${rowIndex + 1} 行`}
                  onClick={() => setValue(table.filter((_, i) => i !== rowIndex))}>删除</button>
              </th>
              {Array.from({ length: width }, (_, column) => (
                <td key={column}><textarea aria-label={`第 ${rowIndex + 1} 行第 ${column + 1} 列`} rows={2}
                  disabled={locked} value={row[column] ?? ""}
                  onChange={(event) => setValue(pasteParameterCells(table, [[event.target.value]], rowIndex, column))}
                  onPaste={(event) => {
                    const text = event.clipboardData.getData("text/plain");
                    if (!text.includes("\t") && !text.includes("\n")) return;
                    event.preventDefault();
                    setValue(pasteParameterCells(table, parseParameterPaste(text), rowIndex, column));
                  }} /></td>
              ))}
            </tr>
          ))}</tbody>
        </table>
      </div>
      <div className="parameter-table__actions">
        <button type="button" disabled={locked} onClick={() => setValue([...table, Array(width).fill("")])}>添加行</button>
        <button type="button" disabled={locked} onClick={() => setValue(table.map((row) => [...Array.from({ length: width }, (_, i) => row[i] ?? ""), ""]))}>添加列</button>
      </div>
    </div>
  );
};
