export function validateRegistration(value) {
  const { event, name, email, roll } = value ?? {};
  if (
    typeof event !== "string" ||
    ![name, email, roll].every(
      (field) =>
        typeof field === "string" &&
        field.trim().length >= 2 &&
        field.length <= 150,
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
