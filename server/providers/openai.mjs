export const openai = {
  url: 'https://api.openai.com/v1/responses',
  build({ model, instructions, text, image, schema, name, maxTokens }) {
    const content = [{ type: 'input_text', text }]
    if (image) content.push({ type: 'input_image', image_url: image, detail: 'high' })
    return {
      model, instructions, input: [{ role: 'user', content }], store: false,
      max_output_tokens: maxTokens,
      text: { format: { type: 'json_schema', name, strict: true, schema } },
    }
  },
  read(result) {
    const content = (result.output ?? []).flatMap((item) => item.content ?? [])
    return {
      incomplete: result.status !== 'completed',
      refused: content.some((item) => item.type === 'refusal') || result.incomplete_details?.reason === 'content_filter',
      text: content.filter((item) => item.type === 'output_text').map((item) => item.text).join('\n'),
      usage: { input: result.usage?.input_tokens, output: result.usage?.output_tokens, total: result.usage?.total_tokens },
    }
  },
}
