const limit = 32
const blockLimit = 4

export function displayNameProblem(value: string) {
  const name = value.normalize('NFC').trim().replace(/ {2,}/g, ' ')
  if (!name) return 'Name can\'t be blank.'
  if ([...name].length > limit) return `Use at most ${limit} characters.`
  if (!/^[\p{L}\p{M}\p{N} '’\-_█]+$/u.test(name) || /\p{Default_Ignorable_Code_Point}/u.test(name))
    return 'Use only letters, numbers, spaces, hyphens, underscores, and apostrophes.'
  if (!/[\p{L}\p{N}]/u.test(name)) return 'Include at least one letter or number.'
  if (/^\p{M}/u.test(name) || /\p{M}{4,}/u.test(name)) return 'Too many accent marks.'
  if ((name.match(/█/g)?.length ?? 0) > blockLimit) return `Use at most ${blockLimit} █ characters.`
  return ''
}
