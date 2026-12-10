import {test, expect} from '@playwright/test';
import {campaignEmail} from '../../lib/campaigns.mjs';

for (const width of [320, 1024]) {
  test('campaign emails retain paragraph spacing at '+width+'px', async ({page}) => {
    const job = {
      id:'22222222-2222-4222-8222-222222222222', recipient:'test@example.org',recipient_name:'Arun',
      subject:'A project brief with a subject that wraps on a narrow screen',
      body:'The project brief is attached.\r\n\r\n\r\nWould you like to arrange a visit?'
    };
    const mail = campaignEmail(job,{resend:{settings:{}},business:{settings:{}}},'https://indiagully.com','render-test-only');
    await page.setViewportSize({width,height:800});
    await page.route('https://indiagully.com/**', route => route.abort());
    await page.setContent(mail.html);
    const geometry = await page.locator('p').evaluateAll(paragraphs => {
      const boxes = paragraphs.map(p => p.getBoundingClientRect());
      return {
        gaps:boxes.slice(1).map((box,i) => box.top-boxes[i].bottom),
        signatureLines:boxes.at(-1).height/parseFloat(getComputedStyle(paragraphs.at(-1)).lineHeight),
        pageWidth:document.documentElement.scrollWidth,
      };
    });
    expect(geometry.gaps).toEqual([12,12,12]);
    expect(geometry.signatureLines).toBe(2);
    expect(geometry.pageWidth).toBeLessThanOrEqual(width);
  });
}
