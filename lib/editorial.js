import { published } from "./cms";
import { leadership, companyPages, caseStudies } from "./company.mjs";
function sorted(records) {
  return [...records].sort((a, b) =>
    Number(a.public_data.sort_order || 999) - Number(b.public_data.sort_order || 999));
}
export async function companyPeople() {
  return sorted(await published("person") ?? leadership);
}
export async function companyWork() {
  return sorted(await published("project") ?? caseStudies);
}
export async function companyContent() {
  const [people, pages, work] = await Promise.all([companyPeople(), published("page"), companyWork()]);
  return {people, pages: new Map((pages ?? companyPages).map(row => [row.slug, row])), work};
}
