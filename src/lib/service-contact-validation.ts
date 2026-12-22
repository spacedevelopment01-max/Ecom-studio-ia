/** Same scalar contact validation for the native Activity form and exact free conversation edits. */
import {HttpError} from './auth';
import {L} from './i18n-server';
export const SERVICE_CONTACT_LIMITS={area:300,phone:40,email:160} as const;
export type ServiceContactField=keyof typeof SERVICE_CONTACT_LIMITS;
export function checkedServiceContact(field:ServiceContactField,value:string):string{
 if(typeof value!=='string'||value.length>SERVICE_CONTACT_LIMITS[field])throw new HttpError(400,L("Cette coordonnée est trop longue.","This contact detail is too long."));
 const text=value.trim();if(field==='email'&&text&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text))throw new HttpError(400,L("Cette adresse e-mail n'est pas correcte.","This e-mail address isn't correct."));
 return text;
}
