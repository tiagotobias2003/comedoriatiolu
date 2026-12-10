import { test, expect } from 'bun:test';
import { promotionSchema, promotionContactSchema, promotionRegistrationSchema, canRegisterPromotion, promotionParticipantFilter } from './promotion-rules';
const contact = {name:'Cliente Teste',address:'Rua de teste, 10',phone:'(82) 99999-1234',email:''};
test('balcão identifica participante pelo mesmo WhatsApp cadastrado na promoção', () => {
  expect(promotionParticipantFilter('(82) 99999-1234')).toEqual({ field: 'phone', value: '5582999991234' });
  expect(promotionParticipantFilter('5582999991234')).toEqual({ field: 'phone', value: '5582999991234' });
  expect(promotionParticipantFilter('Cliente Teste')).toEqual({ field: 'name', value: 'Cliente Teste' });
});
test('busca do balcão aceita o código da promoção e mantém nome e WhatsApp', () => {
  expect(promotionParticipantFilter('11111111-1111-4111-8111-111111111111')).toEqual({ field: 'token', value: '11111111-1111-4111-8111-111111111111' });
  expect(promotionParticipantFilter(' 11111111-1111-4111-8111-111111111111 ')).toEqual({ field: 'token', value: '11111111-1111-4111-8111-111111111111' });
  expect(promotionParticipantFilter('11111111-1111-4111-8111-11111111111A')).toEqual({ field: 'token', value: '11111111-1111-4111-8111-11111111111a' });
  expect(promotionParticipantFilter('Ana')).toEqual({ field: 'name', value: 'Ana' });
  expect(promotionParticipantFilter('999991234')).toEqual({ field: 'name', value: '999991234' });
});
test('promoção aceita imagem opcional e remoção sem aceitar URL externa', () => {
  const promotion = { name: 'Promoção teste', description: '', active: true };
  const path = '11111111-1111-4111-8111-111111111111/22222222-2222-4222-8222-222222222222.png';
  expect(promotionSchema.parse({ ...promotion, image_path: path }).image_path).toBe(path);
  expect(promotionSchema.parse({ ...promotion, image_path: null }).image_path).toBeNull();
  expect(promotionSchema.safeParse(promotion).success).toBe(true);
  expect(promotionSchema.safeParse({ ...promotion, image_path: 'https://example.com/image.png' }).success).toBe(false);
});
test('cadastro promocional exige nome', () => expect(promotionContactSchema.safeParse({...contact,name:''}).success).toBe(false));
test('cadastro promocional exige endereço', () => expect(promotionContactSchema.safeParse({...contact,address:''}).success).toBe(false));
test('cadastro promocional exige WhatsApp com DDD', () => {
  expect(promotionContactSchema.safeParse({...contact,phone:'999991234'}).success).toBe(false);
  expect(promotionContactSchema.parse(contact).phone).toBe('5582999991234');
});
test('email é opcional e validado quando informado', () => {
  expect(promotionContactSchema.safeParse(contact).success).toBe(true);
  expect(promotionContactSchema.safeParse({...contact,email:'inválido'}).success).toBe(false);
});
test('promoção encerrada não aceita cadastro', () => {expect(canRegisterPromotion(false)).toBe(false);expect(canRegisterPromotion(true)).toBe(true);});
test('cadastro não aceita permissões ou ausência de consentimento', () => {
  const input={...contact,token:'11111111-1111-4111-8111-111111111111',visitId:'22222222-2222-4222-8222-222222222222',consent:true};
  expect(promotionRegistrationSchema.safeParse({...input,role:'admin'}).success).toBe(false);
  expect(promotionRegistrationSchema.safeParse({...input,consent:false}).success).toBe(false);
});