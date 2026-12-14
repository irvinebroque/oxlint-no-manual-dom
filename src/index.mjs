import { propertyName } from './ast.mjs';

export const rule = {
  meta: {
    type: 'problem',
    docs: {
      description:
        'Disallow imperative DOM assembly via document.createElement, appendChild, replaceChildren, and innerHTML assignments.',
    },
    schema: [],
  },
  create(context) {
    function forbid(node) {
      context.report({
        node,
        message: 'Move manual DOM assembly into a shared component or hook.',
      });
    }
    return {
      CallExpression(node) {
        const { callee } = node;
        if (callee.type !== 'MemberExpression') {
          return;
        }
        const name = propertyName(callee);
        if (
          name === 'appendChild' ||
          name === 'replaceChildren' ||
          (name === 'createElement' && callee.object.name === 'document')
        ) {
          forbid(node);
        }
      },
      AssignmentExpression(node) {
        if (node.left.type === 'MemberExpression' && propertyName(node.left) === 'innerHTML') {
          forbid(node);
        }
      },
    };
  },
};

export default {
  meta: { name: 'oxlint-no-manual-dom' },
  rules: { 'no-manual-dom': rule },
};
