// Run: node utils/qualifyingCondition.test.mjs
import assert from 'node:assert/strict';
import { getConditionGroup, getSelectedConditions } from './domParser.js';
import { EventTracker } from './eventTracker.js';
import { PayloadBuilder } from './payloadBuilder.js';

const labels = ['Trauma', 'Shock', 'Acute Stroke', 'Cardiac arrest', 'Rabies Exposure'];
const buttons = labels.map(textContent => ({ textContent, className: 'off' }));
const group = {
  previousElementSibling: { textContent: 'Qualifying condition' },
  querySelectorAll: () => buttons,
};
const target = { closest: () => ({ parentElement: group }) };

assert.equal(getConditionGroup(target), group);
assert.equal(getConditionGroup({ closest: () => null }), null);
assert.deepEqual(getSelectedConditions(group), []);

const builder = new PayloadBuilder();
let sends = 0;
const tracker = new EventTracker({
  onFieldChange: (name, value) => builder.updateField(name, value),
  onAutoSend: () => sends++,
  onSubmit: () => assert.fail('a condition click must not submit'),
});

// The form restyles after the capture listener runs, so restyle after the click.
const click = async (index, className) => {
  tracker._handleClick({ target });
  buttons[index].className = className;
  await new Promise(resolve => setTimeout(resolve, 5));
  return builder.build().incidentInfo.qualifyingCondition;
};

assert.equal(await click(1, 'on'), 'Shock');
assert.equal(await click(2, 'on'), 'Shock, Acute Stroke');
assert.equal(await click(1, 'off'), 'Acute Stroke');
assert.equal(await click(2, 'off'), '');
assert.equal(sends, 4);
console.log('ok');
