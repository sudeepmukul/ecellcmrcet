export function escapeText(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export function question(field) {
  const attributes =
    'name="' + field.id + '" ' + (field.required ? "required" : "");
  let input;
  if (field.type === "select") {
    input =
      "<select " +
      attributes +
      '><option value="">Choose an option</option>' +
      field.options
        .map((choice) => "<option>" + escapeText(choice) + "</option>")
        .join("") +
      "</select>";
  } else if (field.type === "textarea") {
    input = '<textarea maxlength="1000" ' + attributes + "></textarea>";
  } else {
    input =
      '<input type="' +
      field.type +
      '" maxlength="1000" ' +
      attributes +
      (field.type === "checkbox"
        ? ' value="Yes"'
        : field.type === "number"
          ? ' step="any"'
          : "") +
      ">";
  }
  return (
    "<label>" +
    escapeText(field.label) +
    (field.required ? " *" : " (optional)") +
    input +
    "</label>"
  );
}
