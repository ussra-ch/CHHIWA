import { AiService } from './ai.service.js';

describe('AI provider boundary', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });
  const sources = [
    {
      id: 'menu-id',
      type: 'MENU_ITEM',
      title: 'Tajine',
      content: '65 MAD',
      href: '/menu/items/menu-id',
    },
  ];
  it('does not contact a provider until explicitly configured', async () => {
    vi.stubEnv('OPENAI_API_KEY', '');
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    expect(await new AiService().answer('Tajine ?', 'fr', sources)).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it('parses structured responses, disables remote storage, and rejects invented citations', async () => {
    vi.stubEnv('OPENAI_API_KEY', 'test-key');
    vi.stubEnv('OPENAI_CHAT_MODEL', 'test-model');
    const payload = (ids: string[]) => ({
      status: 'completed',
      output: [
        {
          type: 'message',
          content: [
            {
              type: 'output_text',
              text: JSON.stringify({ answer: '65 MAD', sourceIds: ids }),
            },
          ],
        },
      ],
    });
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: () => Promise.resolve(payload(['menu-id'])),
    });
    vi.stubGlobal('fetch', fetchMock);
    expect(
      (
        await new AiService().answer(
          'Prix ?',
          'fr',
          sources,
          Array.from({ length: 10 }, () => ({
            role: 'USER',
            content: 'a'.repeat(3000),
          })),
        )
      )?.answer,
    ).toBe('65 MAD');
    const body = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(body.store).toBe(false);
    const context = JSON.parse(body.input).recentConversation;
    expect(context).toHaveLength(8);
    expect(context[0].content).toHaveLength(2000);
    expect(body.tools).toBeUndefined();
    fetchMock.mockResolvedValue({
      ok: true,
      json: () => Promise.resolve(payload(['invented'])),
    });
    expect(await new AiService().answer('Prix ?', 'fr', sources)).toBeNull();
  });
  it('supports Arabizi conversation with bounded guidance and no invented citations', async () => {
    vi.stubEnv('OPENAI_API_KEY', 'test-key');
    vi.stubEnv('OPENAI_CHAT_MODEL', 'test-model');
    const fetchMock = vi
      .fn()
      .mockResolvedValue({
        ok: true,
        json: async () => ({
          status: 'completed',
          output: [
            {
              type: 'message',
              content: [
                {
                  type: 'output_text',
                  text: JSON.stringify({
                    answer: 'Salam! N3awnek tkhtar?',
                    sourceIds: [],
                  }),
                },
              ],
            },
          ],
        }),
      });
    vi.stubGlobal('fetch', fetchMock);
    const reply = await new AiService().answer('salam labas', 'dar', [], [], {
      groundedDraft: 'Salam!',
      preferences: {},
      allowedRecommendations: [],
    });
    expect(reply?.answer).toContain('Salam');
    const body = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(body.instructions).toContain('Moroccan Darija in Latin script');
    expect(body.instructions).toContain('sweet-and-savory');
    expect(JSON.parse(body.input).guidance.groundedDraft).toBe('Salam!');
  });
  it('falls back without leaking provider errors', async () => {
    vi.stubEnv('OPENAI_API_KEY', 'test-key');
    vi.stubEnv('OPENAI_CHAT_MODEL', 'test-model');
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false }));
    expect(await new AiService().answer('Prix ?', 'fr', sources)).toBeNull();
  });
});
