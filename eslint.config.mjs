import globals from 'globals';
export default [{
 files:['**/*.js','**/*.mjs'],
 languageOptions:{ecmaVersion:'latest',sourceType:'module',globals:{...globals.browser,...globals.node}},
 rules:{
  'no-undef':'error',
  'no-use-before-define':['error',{functions:false,classes:true,variables:true}],
  'no-redeclare':'error'
 }
}];
