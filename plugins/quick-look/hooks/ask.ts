/** Asks Claude to offer closed questions as a pick, so the person taps an answer instead of typing it. */
export const ASK_CHOICES_RULE = {
  id: 'quick-look:ask-choices',
  text:
    'When a question to the person has a closed set of answers, such as yes or no or a few alternatives, ' +
    'ask it with the AskUserQuestion tool instead of writing it in your reply, so they can pick without typing. ' +
    'Put what they need to decide in the question itself. Open questions stay in your reply.',
  scope: 'session',
} as const
