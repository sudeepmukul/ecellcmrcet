import { events } from "./public/data.js";

export function validateRegistration(value) {
  const { event, name, email, roll } = value ?? {};
  if (
    !events.some((item) => item.id === event) ||
    ![name, email, roll].every(
      (field) =>
        typeof field === "string" && field.trim().length >= 2 && field.length <= 150,
    ) ||
    !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) ||
    !/^[a-z0-9-]{3,25}$/i.test(roll)
  ) {
    return null;
  }
  return {
    event,
    name: name.trim(),
    email: email.toLowerCase(),
    roll: roll.toUpperCase(),
  };
}
