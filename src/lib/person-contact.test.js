import { test, expect } from 'bun:test';
import { personContactSchema, newEmployeeSchema, employeeCreationMessage } from './person-contact';
import { accessTabs } from './access-rules';
const contact = {userId:'11111111-1111-4111-8111-111111111111',name:'Cliente',phone:'',address:''};
test('edição de contatos é exclusiva da administração',()=>{
  expect(accessTabs('admin','approved')).toContain('administration');
  for(const role of ['gerente','caixa','entregador']) expect(accessTabs(role,'approved')).not.toContain('administration');
});
test('contatos não alteram permissões do colaborador',()=>{
  expect(personContactSchema.safeParse({...contact,role:'admin'}).success).toBe(false);
  expect(personContactSchema.parse(contact)).toEqual(contact);
});
test('senha provisória do colaborador precisa de letras e números',()=>{
  expect(newEmployeeSchema.safeParse({name:'Colaborador',email:'colaborador@example.com',password:'12345678',phone:'',role:'caixa',unitId:null}).success).toBe(false);
  expect(newEmployeeSchema.safeParse({name:'Colaborador',email:'colaborador@example.com',password:'seguro2026',phone:'',role:'caixa',unitId:null}).success).toBe(true);
});

test('falha de senha informa como corrigir o cadastro',()=>{
  expect(employeeCreationMessage('weak_password: password is too weak')).toContain('senha provisória');
});
