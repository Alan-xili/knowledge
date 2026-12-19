export const deepseek = {
  url: 'https://api.deepseek.com/chat/completions',
  build({ model, instructions, text, image, schema, example, maxTokens }) {
    const content = image ? [{ type: 'text', text }, { type: 'image_url', image_url: { url: image, detail: 'high' } }] : text
    return {
      model, thinking: { type: 'disabled' }, max_tokens: maxTokens,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: instructions + '\n只返回 JSON 对象。JSON Schema：' + JSON.stringify(schema) + '\nJSON 示例（只参考结构，以用户资料为准）：' + JSON.stringify(example) },
        { role: 'user', content },
      ],
    }
  },
  read(result) {
    const choice = result.choices?.[0]
    return {
      incomplete: choice?.finish_reason !== 'stop',
      refused: Boolean(choice?.message?.refusal) || choice?.finish_reason === 'content_filter',
      text: choice?.message?.content,
      usage: { input: result.usage?.prompt_tokens, output: result.usage?.completion_tokens, total: result.usage?.total_tokens },
    }
  },
}
