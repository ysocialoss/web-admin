const limit = 32
const emoji = new RegExp('\\p{RGI_Emoji}', 'gv')

export function displayNameProblem(value: string) {
  const name = value.normalize('NFC').trim().replace(/ {2,}/g, ' ')
  if (!name) return 'Name can\'t be blank.'
  if ([...name].length > limit) return `Use at most ${limit} characters.`
  const rest = name.replace(emoji, 'x')
  if (!/^[\p{L}\p{M}\p{N}\p{P}\p{S} ]+$/u.test(rest) || /\p{Default_Ignorable_Code_Point}|\u2800/u.test(rest))
    return 'Remove invisible, control, or text direction characters.'
  if (/^\p{M}/u.test(name) || /\p{M}{4,}/u.test(name)) return 'Too many accent marks.'
  return ''
}
