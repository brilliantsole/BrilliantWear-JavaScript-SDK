export function capitalizeFirstCharacter(string: string) {
  return string[0].toUpperCase() + string.slice(1);
}

export function removeRedundantCharacters(string: string) {
  return [...new Set(string)].join("");
}

export function removeSubstrings(string: string, substrings: string[]): string {
  let result = string;
  for (const sub of substrings) {
    result = result.split(sub).join("");
  }
  return result;
}
