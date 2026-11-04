import ts from 'typescript';
import {readFileSync} from 'node:fs';
const dictionary=JSON.parse(readFileSync(new URL('../ui/en.json',import.meta.url),'utf8'));
const keys=Object.keys(dictionary);
const states=new Set(['verbunden','getrennt','nicht eingerichtet','bereit zum Starten','verbindet','verbindet erneut','Einrichtung unvollständig','Fehler','unbekannt']);
function inStaticMap(node){for(let p=node.parent;p;p=p.parent)if(ts.isVariableDeclaration(p)&&['pageNames','symbols'].includes(p.name.getText()))return true;return false;}
export function localizeSource(source,{extraKeys=[]}={}){
 const activeKeys=[...keys,...extraKeys];
 const parsed=ts.createSourceFile('app.js',source,ts.ScriptTarget.Latest,true,ts.ScriptKind.JS);
 const result=ts.transform(parsed,[context=>root=>{
  function visit(node){
   if(ts.isTemplateExpression(node)||ts.isNoSubstitutionTemplateLiteral(node)){const visited=ts.visitEachChild(node,visit,context);return ts.factory.createTaggedTemplateExpression(ts.factory.createIdentifier('ui'),undefined,visited);}
   if(ts.isStringLiteral(node)&&!states.has(node.text)&&!inStaticMap(node)&&activeKeys.some(key=>node.text.includes(key))){
    const p=node.parent;if((ts.isPropertyAssignment(p)&&p.name===node)||(ts.isElementAccessExpression(p)&&p.argumentExpression===node)||(ts.isCallExpression(p)&&['t','uiText'].includes(p.expression.getText())))return node;
    return ts.factory.createCallExpression(ts.factory.createIdentifier('uiText'),undefined,[ts.factory.createStringLiteral(node.text)]);
   }
   return ts.visitEachChild(node,visit,context);
  }
  return ts.visitNode(root,visit);
 }]);
 const output=ts.createPrinter({newLine:ts.NewLineKind.LineFeed}).printFile(result.transformed[0]);result.dispose();
 return `import {language,locale,setLanguage,t,uiText,ui} from '/i18n.js';\n`+output;
}
