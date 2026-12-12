import { validateWithSchema } from '../../../engine/runtime/src/schema/mini-json-schema.mjs';

function issueField(issuePath) {
  const match = /^\$\.([^.[\]]+)/.exec(issuePath);
  return match?.[1];
}

function formatIssue(tool, issues) {
  const issue = issues.find(({ message }) => message === 'is not allowed by schema') ?? issues[0];
  const field = issueField(issue.path);
  const declaredType = tool.inputSchema.properties?.[field]?.type;
  const required = tool.inputSchema.required?.includes(field);

  if (issue.message === 'is not allowed by schema' && field) {
    return `${tool.name}: unexpected argument \`${field}\`.`;
  }
  if (issue.path === '$') {
    return `${tool.name}: arguments must be an object.`;
  }
  if (field === 'path') {
    return 'The `path` argument is required and must be a non-empty string.';
  }
  if (field === 'ticks' && required &&
    ['run_replay', 'run_replay_artifact', 'plan_loop'].includes(tool.name)) {
    return `${tool.name}: \`ticks\` is required and must be an integer >= 0.`;
  }
  if (issue.message === 'is required' && field) {
    return `${tool.name}: \`${field}\` is required.`;
  }
  if (declaredType === 'boolean') {
    return `${tool.name}: \`${field}\` must be a boolean when provided.`;
  }
  if (declaredType === 'string' && !required) {
    return `${tool.name}: \`${field}\` must be a non-empty string when provided.`;
  }
  if (declaredType === 'integer' && !required) {
    return `${tool.name}: \`${field}\` must be an integer when provided.`;
  }
  if (field === 'keys' && declaredType === 'array') {
    return `${tool.name}: \`keys\` is required and must be a non-empty array of strings.`;
  }
  return `${tool.name}: invalid arguments at ${issue.path}: ${issue.message}.`;
}

export function validateToolArguments(tool, args) {
  const issues = validateWithSchema(args, tool.inputSchema);
  if (issues.length === 0) {
    return null;
  }

  const errorMessage = formatIssue(tool, issues);
  return {
    ok: false,
    errorName: 'ToolInputError',
    errorMessage,
    issues
  };
}
