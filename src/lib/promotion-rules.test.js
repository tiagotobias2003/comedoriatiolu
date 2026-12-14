import { test, expect } from 'bun:test';
import { promotionSchema, promotionContactSchema, promotionRegistrationSchema, canRegisterPromotion, promotionParticipantFilter, promotionDiscount, promotionAvailability } from './promotion-rules';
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
test('desconto fixo abate reais sem alterar a entrega', () => {
  expect(4900 + 600 - promotionDiscount(4900, 'fixed', 1000)).toBe(4500);
});
test('desconto percentual incide sobre produtos e arredonda em centavos', () => {
  expect(promotionDiscount(4900, 'percent', 10)).toBe(490);
  expect(promotionDiscount(999, 'percent', 15)).toBe(150);
});
test('desconto não gera subtotal negativo', () => expect(promotionDiscount(500, 'fixed', 1000)).toBe(500));
test('limite de participantes bloqueia somente novas vagas', () => {
  expect(promotionAvailability(true, null, 50, 49)).toBe('Ativa');
  expect(promotionAvailability(true, null, 50, 50)).toBe('Vagas esgotadas');
  expect(promotionAvailability(true, null, null, 100)).toBe('Ativa');
});
test('validade encerra no instante limite', () => {
  const expiry='2026-12-31T23:59:00-03:00';
  expect(promotionAvailability(true, expiry, null, 0, Date.parse(expiry)-1)).toBe('Ativa');
  expect(promotionAvailability(true, expiry, null, 0, Date.parse(expiry))).toBe('Expirada');
});
test('código personalizado normaliza e não aceita porcentagem acima de 100', () => {
  const promotion={name:'Natal',description:'',active:true};
  expect(promotionSchema.parse({...promotion,custom_code:'natal10'}).custom_code).toBe('NATAL10');
  expect(promotionSchema.safeParse({...promotion,participant_limit:0}).success).toBe(false);
  expect(promotionSchema.safeParse({...promotion,discount_type:'percent',discount_value:101}).success).toBe(false);
});

test('consulta de cupons exige código, nome e WhatsApp válidos', async () => {
  const { myCouponsSchema } = await import('./promotion-rules');
  expect(myCouponsSchema.safeParse({code:'',name:'Cliente',phone:'(82) 99999-1234'}).success).toBe(false);
  expect(myCouponsSchema.safeParse({code:'TL-ABCD2345',name:'',phone:'(82) 99999-1234'}).success).toBe(false);
  expect(myCouponsSchema.safeParse({code:'TL-ABCD2345',name:'Cliente',phone:'123'}).success).toBe(false);
});
test('consulta compara nome normalizado e telefone exato do titular', async () => {
  const { matchesPromotionContact } = await import('./promotion-rules');
  expect(matchesPromotionContact('José Silva','5582999991234',' JOSE  SILVA ','5582999991234')).toBe(true);
  expect(matchesPromotionContact('José Silva','5582999991234','Outra Pessoa','5582999991234')).toBe(false);
  expect(matchesPromotionContact('José Silva','5582999991234','José Silva','5582999990000')).toBe(false);
});
test('recuperação aceita apenas nome e WhatsApp, sem código ou dados extras', async () => {
  const { couponRecoverySchema } = await import('./promotion-rules');
  expect(couponRecoverySchema.parse({name:' José  Silva ',phone:'(82) 99999-1234'})).toEqual({name:'José  Silva',phone:'5582999991234'});
  expect(couponRecoverySchema.safeParse({name:'',phone:'(82) 99999-1234'}).success).toBe(false);
  expect(couponRecoverySchema.safeParse({name:'José Silva',phone:'123'}).success).toBe(false);
  expect(couponRecoverySchema.safeParse({name:'José Silva',phone:'(82) 99999-1234',code:'TL-ABCD2345'}).success).toBe(false);
});
test('cupom distingue válidos, utilizados, expirados e encerrados', async () => {
  const { couponStatus } = await import('./promotion-rules');
  expect(couponStatus(null,true,null)).toBe('Válido');
  expect(couponStatus('2026-12-12',false,'2026-12-12')).toBe('Já utilizado');
  expect(couponStatus(null,true,'2026-12-12',Date.parse('2026-12-13'))).toBe('Expirado');
  expect(couponStatus(null,false,null)).toBe('Promoção encerrada');
});
