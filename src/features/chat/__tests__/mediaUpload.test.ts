import { mediaRefusal, tooBigMb } from '../mediaUpload';

jest.mock('expo-image-picker', () => ({ VideoExportPreset: { H264_1280x720: 6 } }));

describe('mediaRefusal: por que o anexo não foi', () => {
  it('mostra o motivo do servidor quando ele recusou o arquivo', () => {
    expect(mediaRefusal({ response: { status: 400, data: { message: 'Vídeo longo demais.' } } })).toBe('Vídeo longo demais.');
  });
  it('queda de rede ou erro interno não vira motivo', () => {
    expect(mediaRefusal(new Error('Network Error'))).toBeNull();
    expect(mediaRefusal({ response: { status: 500, data: { message: 'Internal server error' } } })).toBeNull();
    expect(mediaRefusal({ response: { status: 400, data: { message: ['a', 'b'] } } })).toBeNull();
  });
});

it('tooBigMb recusa antes de subir, com o limite de cada tipo', () => {
  const MB = 1024 * 1024;
  expect(tooBigMb(51 * MB, 'image/jpeg')).toBe(50);
  expect(tooBigMb(90 * MB, 'video/mp4')).toBeNull();
  expect(tooBigMb(101 * MB, undefined)).toBe(100);
  expect(tooBigMb(undefined, 'image/jpeg')).toBeNull();
});
