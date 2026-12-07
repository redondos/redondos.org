import { wireEmailCopy } from "./email";

const link = document.querySelector<HTMLAnchorElement>(".email");
const status = document.querySelector<HTMLElement>(".copied");
if (link && status) wireEmailCopy(link, status);
