// first.js - Money before there are any figures. What is had is the
// household's, whichever house it is; what work costs belongs to the one
// being worked on. Neither can be typed here, so each says the line to say.
import { html } from '../../vendor/ui.js';
import { Button } from '../../ui/kit.js';
import { First } from '../../home/plans/which-house.js';

export const NoMoney = ({ d }) => html`<${First} data=${d} icon="money" title="What we have, and what it has to do" act=${html`<${Button} href="#/bills">See the bills<//>`} ask="Go through our money with me, one question at a time: what we have saved, what we owe, and what we could put aside each month.">Savings and debts in one sum, and when there would be enough for the work. Only figures one of you has confirmed are counted.<//>`;

export const NoCosts = ({ d }) => html`<${First} data=${d} icon="money" title="No costs yet" ask="Go through the work with me and put a likely price on each job." says=${{
  none: { title: 'What the work would cost', body: 'It is added up once there is a house, and the jobs it needs have a price.', ask: 'We have a house. Set it up, then help me put a price on the work it needs.' },
  choose: { title: 'Which house?', body: 'Costs are added up for one house at a time.' },
  considered: { title: (n) => `Not added up for ${n}`, body: 'The pot, the costs and the dates are worked out for the house being worked on, and this is not that one.', ask: (n) => `Work up ${n}: what would the work come to, and how would we pay for it?` },
}}>Each job with its price, added up by room and by kind of work.<//>`;
