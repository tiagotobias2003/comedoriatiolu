import { test, expect } from 'bun:test';
import { promotionContactSchema, promotionRegistrationSchema, canRegisterPromotion } from './promotion-rules';
const contact = {name:'Cliente Teste',address:'Rua de teste, 10',phone:'(82) 99999-1234',email:''};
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