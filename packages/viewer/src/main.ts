import { SCHEMA_VERSION } from '@psim/contract';
import './style.css';

const status = document.querySelector('#contract-status');
if (status) status.textContent = `Model contract ${SCHEMA_VERSION} ready.`;
