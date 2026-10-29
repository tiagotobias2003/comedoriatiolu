import {expect,test} from "bun:test";
import {isNetworkFailure,offlineLabel} from "./offline-rules";

test("sem internet a venda fica na fila para reenviar",()=>{
  expect(isNetworkFailure(new Error("qualquer coisa"),false)).toBe(true);
  expect(isNetworkFailure(new TypeError("Failed to fetch"),true)).toBe(true);
});
test("recusa do servidor com internet vai para revisão, não é reenviada",()=>{
  expect(isNetworkFailure(new Error("Um item não está mais disponível."),true)).toBe(false);
});
test("número provisório da venda offline",()=>{
  expect(offlineLabel(3)).toBe("OFF-3");
});
