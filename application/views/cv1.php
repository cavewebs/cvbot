<!DOCTYPE html>
<html>
<head>
  <title>
  	
  </title>
</head>
		<body>
		<style type="text/css">
			h1,h2,h3,h4{
				font-weight: bold;
			}
		</style>
		<div style="text-align: center;">
<p style="line-height: 1.38; margin: 0pt -1.5pt 0pt -0.75pt;"><span style="font-size: 11pt; font-family: Roboto; color: #050505; background-color: transparent; font-weight: 400; font-variant: normal; text-decoration: none; vertical-align: baseline; white-space: pre-wrap;"><?php echo $contactDetails->cd_address ?></span></p>
<p style="line-height: 1.38; margin: 0pt -1.5pt 0pt -0.75pt;"><span style="font-size: 11pt; font-family: Roboto; color: #050505; background-color: transparent; font-weight: 400; font-variant: normal; text-decoration: none; vertical-align: baseline; white-space: pre-wrap;"><?php echo ucfirst($contactDetails->cd_city).' - '.ucfirst($contactDetails->cd_state) .' '.$contactDetails->cd_zipcode.', '.ucfirst($contactDetails->cd_country); ?></span></p>
<p style="line-height: 1.38; margin: 0pt -1.5pt 0pt -0.75pt;"><span style="font-size: 11pt; font-family: Roboto; color: #e91d63; background-color: transparent; font-weight: 400; font-variant: normal; text-decoration: none; vertical-align: baseline; white-space: pre-wrap;"><?php echo $contactDetails->cd_phone?></span></p>
<p style="line-height: 1.38; margin: 0pt -1.5pt 0pt -0.75pt;"><span style="font-size: 11pt; font-family: Roboto; color: #e91d63; background-color: transparent; font-weight: 400; font-variant: normal; text-decoration: none; vertical-align: baseline; white-space: pre-wrap;"><?php echo $contactDetails->cd_email ?> </span></p>
<p style="line-height: 1.2; margin-top: 16pt; margin-bottom: 0pt; margin-left: -0.75pt;"><span style="font-size: 24pt; font-family: Roboto; color: #111111; background-color: transparent; font-weight: 400; font-variant: normal; text-decoration: none; vertical-align: baseline; white-space: pre-wrap;"><?php echo ucfirst($biodata->f_name).' '.ucfirst($biodata->l_name) ?>
	
</span>
<hr></p>
<p>&nbsp;</p><?php if($summary){ ?>
<h1 style="line-height: 1.44; font-weight: bold; margin-top: 24pt; margin-bottom: 0pt; "><span style="font-size: 12pt; font-family: Roboto; color: #111111; background-color: transparent; font-weight: 400; font-variant: normal; text-decoration: none;">PROFESSIONAL SUMMARY</span></h1>
<p style="line-height: 1.44; margin-top: 6pt; margin-bottom: 0pt; margin-left: -0.75pt;"><span style="font-size: 11pt; font-family: Roboto; color: #111222; background-color: transparent; font-weight: 400; font-variant: normal; text-decoration: none;"><?php  if($summary){ echo ucfirst($summary->sm_info); } ?> </span></p>
</div> <?php }?>

<?php if($skills){ ?>
<h1 style="line-height: 1.44; font-weight: bold; margin-top: 14pt; margin-bottom: 0pt; margin-left: -0.75pt;"><span style="font-size: 12pt; font-family: Roboto; color: #111111; background-color: transparent; font-weight: 400; font-variant: normal; text-decoration: none; ">SKILLS</span></h1> 
				<ul  style="margin-top: 0pt; margin-bottom: 0pt;">
							<?php foreach($skills  as $skill){ ?>
							<li style="list-style-type: disc; font-size: 11pt; font-family: Roboto; color: #111222; background-color: transparent; font-weight: 400; font-variant: normal; text-decoration: none; line-height: 2.44"><span style="font-size: 11pt; font-family: Roboto; color: #111222; background-color: transparent; font-weight: 400; font-variant: normal; text-decoration: none; "><?php echo ucfirst($skill->sk_name) ?>
							</li>
							<?php } ?>
							
						</ul>

 <?php } ?>
<?php if($experiences){ ?>
<h1 style="line-height: 1.44; font-weight: bold; margin-top: 24pt; margin-bottom: 0pt; margin-left: -0.75pt;"><span style="font-size: 15pt; font-family: Roboto; color: #111111; background-color: transparent; font-weight: 400; font-variant: normal; text-decoration: none; vertical-align: baseline; white-space: pre-wrap;">EXPERIENCE</span></h1>
<?php foreach($experiences  as $experience){ ?>
<h2 style="line-height: 1.2; margin-top: 14pt; margin-bottom: 0pt; margin-left: -0.75pt;"><span style="font-size: 13pt; font-family: Roboto; color: #e91d63; background-color: transparent; font-weight: 400; font-variant: normal; text-decoration: none; vertical-align: baseline; white-space: pre-wrap;"><?php echo ucfirst($experience->e_employer); ?>, &nbsp;<?php echo ucfirst($experience->e_city).', '. ucfirst($experience->e_state); ?></span><em><span style="font-size: 11pt; font-family: Roboto; color: #2e4440; background-color: transparent; font-weight: 400; font-variant: normal; text-decoration: none; vertical-align: baseline; white-space: pre-wrap;"> &mdash;  <?php echo ucfirst($experience->e_jobtitle); ?></span></em></h2>
<p style="line-height: 1.44; margin-top: 6pt; margin-bottom: 0pt; margin-left: -0.75pt;"><span style="font-size: 11pt; font-family: Roboto; color: #111222; background-color: transparent; font-weight: 400; font-variant: normal; text-decoration: none; vertical-align: baseline; white-space: pre-wrap;"><?php echo $experience->e_startdate.'   &mdash;  '. $experience->e_enddate; ?></span></p>
<ul style="margin-top: 0pt; margin-bottom: 0pt;">
	<?php $ep = explode(';', $experience->e_info);
				foreach ($ep as $key => $value) {
											if ($value!=NULL or $value !=''){?>
<li style="list-style-type: disc; font-size: 11pt; font-family: Roboto; color: #111222; background-color: transparent; font-weight: 400; font-variant: normal; text-decoration: none; line-height: 2.44"><span style="font-size: 11pt; font-family: Roboto; color: #111222; background-color: transparent; font-weight: 400; font-variant: normal; text-decoration: none; "><?php echo ucfirst($value) ?> </span></li>
				<?php }
				 }?>
				</ul>
				<?php }
				} ?>
				<?php if($education){ ?>
<h1 style="line-height: 1.44; font-weight: bold; margin-top: 24pt; margin-bottom: 0pt; margin-left: -0.75pt;"><span style="font-size: 12pt; font-family: Roboto; color: #111111; background-color: transparent; font-weight: 400; font-variant: normal; text-decoration: none; vertical-align: baseline; white-space: pre-wrap;">EDUCATION</span></h1> <?php }?>

<?php  foreach($education  as $sch){ ?>				

<h2 style="line-height: 1.2; margin-top: 14pt; margin-bottom: 0pt; margin-left: -0.75pt;"><span style="font-size: 13pt; font-family: Roboto; color: #e91d63; background-color: transparent; font-weight: 400; font-variant: normal; text-decoration: none; vertical-align: baseline; white-space: pre-wrap;"><?php echo ucfirst($sch->ed_sch);?>, <?php echo ucfirst($sch->ed_city).', '. ucfirst($sch->ed_state); ?></span><em><span style="font-size: 11pt; font-family: Roboto; color: #2e4440; background-color: transparent; font-weight: 400; font-variant: normal; text-decoration: none; vertical-align: baseline; white-space: pre-wrap;"> &mdash; <?php echo ucfirst($sch->ed_date_grad); ?></span></em></h2>
<p style="line-height: 1.44; margin-top: 6pt; margin-bottom: 0pt; margin-left: -0.75pt;"><span style="font-size: 11pt; font-family: Roboto; color: #111222; background-color: transparent; font-weight: 400; font-variant: normal; text-decoration: none; vertical-align: baseline; white-space: pre-wrap;"><?php echo ucfirst($sch->ed_deg) ?> in <?php echo ucfirst($sch->ed_field);?></span></p>
<p style="line-height: 1.44; margin-top: 6pt; margin-bottom: 0pt; margin-left: -0.75pt;"><span style="font-size: 11pt; font-family: Roboto; color: #111222; background-color: transparent; font-weight: 400; font-variant: normal; text-decoration: none; vertical-align: baseline; white-space: pre-wrap;"><ul>
						<?php $edu = explode(';', $sch->ed_info); 

						foreach ($edu as $key => $value) {
						if ($value!=NULL){
							echo '<li style="list-style-type: disc; font-size: 11pt; font-family: Roboto; color: #111222; background-color: transparent; font-weight: 400; font-variant: normal; text-decoration: none; line-height: 2.44"><span style="font-size: 11pt; font-family: Roboto; color: #111222; background-color: transparent; font-weight: 400; font-variant: normal; text-decoration: none; ">'.ucfirst($value).'</li>';
						} 
						}?>
					</ul>
				</span>
			</p>
			<?php } 
				 ?>
	<?php if($hobbies){ ?>
<h1 style="line-height: 1.44; font-weight: bold; margin-top: 24pt; margin-bottom: 0pt; margin-left: -0.75pt;"><span style="font-size: 12pt; font-family: Roboto; color: #111111; background-color: transparent; font-weight: 400; font-variant: normal; text-decoration: none; vertical-align: baseline; white-space: pre-wrap;">HOBBIES</span></h1>
<p style="line-height: 1.44; margin-top: 6pt; margin-bottom: 0pt; margin-left: -0.75pt;"><span style="font-size: 11pt; font-family: Roboto; color: #111222; background-color: transparent; font-weight: 400; font-variant: normal; text-decoration: none; vertical-align: baseline; white-space: pre-wrap;"><ul>
						<?php foreach($hobbies  as $hobby){ 
							if ($hobby!=NULL){
										 	echo '<li style="list-style-type: disc; font-size: 11pt; font-family: Roboto; color: #111222; background-color: transparent; font-weight: 400; font-variant: normal; text-decoration: none; line-height: 2.44"><span style="font-size: 11pt; font-family: Roboto; color: #111222; background-color: transparent; font-weight: 400; font-variant: normal; text-decoration: none; ">'.ucfirst($hobby->hob_name).'</li>';
										 } 
										}?>
					</ul></span></p>

<?php } ?>

<?php foreach($customSection  as $cust){ 
				if ($cust!=NULL){ ?>
<h1 style="line-height: 1.44; font-weight: bold; margin-top: 24pt; margin-bottom: 0pt; margin-left: -0.75pt;"><span style="font-size: 12pt; font-family: Roboto; color: #111111; background-color: transparent; font-weight: 400; font-variant: normal; text-decoration: none; vertical-align: baseline; white-space: pre-wrap;"><?php echo strtoupper($cust->cus_title);?> </span></h1>
<ul>
						<?php $infList = explode(";", $cust->cus_info); foreach($infList  as $info){ 
							if ($info!=NULL){
										 	echo '<li style="list-style-type: disc; font-size: 11pt; font-family: Roboto; color: #111222; background-color: transparent; font-weight: 400; font-variant: normal; text-decoration: none; line-height: 2.44"><span style="font-size: 11pt; font-family: Roboto; color: #111222; background-color: transparent; font-weight: 400; font-variant: normal; text-decoration: none; ">'.ucfirst($info).'</li>';
											 } 
										}?>
					</ul></span>
			</p>
			<?php  } 
						}?>
		<?php if ($referees!=NULL){ ?>
<h1 style="line-height: 1.44; font-weight: bold; margin-top: 14pt; margin-bottom: 0pt; margin-left: -0.75pt;"><span style="font-size: 12pt; font-family: Roboto; color: #111111; background-color: transparent; font-weight: bold; font-variant: normal; text-decoration: none; ">REFERENCES </span></h1>
<ul>
	<?php foreach($referees as $ref){ 
	if ($ref!=NULL){?>
<span style="font-size: 12pt; font-family: Roboto; color: #111111; background-color: transparent; font-weight: 400; font-variant: normal; text-decoration: none; "><?php echo ucfirst($ref->ref_name); ?>
	</span>
	
	<p style="list-style-type: disc; font-size: 11pt; font-family: Roboto; color: #111222; background-color: transparent; font-weight: 400; font-variant: normal; text-decoration: none; line-height: 2.44"><span style="font-size: 11pt; font-family: Roboto; color: #111222; background-color: transparent; font-weight: 400; font-variant: normal; text-decoration: none; "> 	
	<?php echo ucfirst($ref->ref_title); ?> at <?php echo ucfirst($ref->ref_emp).' - '. ucfirst($ref->ref_city).', '.ucfirst($ref->ref_state).'<br>'.$ref->ref_email.'<br> '.$ref->ref_phone;?>
</span>
				</p> <?php } } ?>
		</section>
			<?php } ?>
	<script type="text/javascript">
				function daga(gq){
					var q = gq;
					if (gq == 1){
						q = 1;
					}
					if (gq == 2){
						q = 2;
					}						
					puyModal({title:'Choose CV Template',loadPage:'chose_design/'+q});
				}

				function dwnld(){
					// var f = __filename.split(__dirname+"/").pop();
						// alert(f);
						$.post("download/cv1",
						)

						.done(function(data){
						// console.log(data);
						// alert(data);
						var dat = JSON.parse(data)
						// alert(dat.nextUrl);
						var feedback = dat.feedback;           
						for (var i in feedback) {
						$('<div class="sent p-2 m-0 position-relative" data-is="Sophia - '+getChatTime()+'"><p class="float-left sohbet2">' + feedback[i] + ' </p></div>').appendTo($('#sohbet'));
						};
						// if(dat.preview_link !==null){
						//      var did1 = "preview_cv/"+dat.preview_link;
						//      $('#prevWindow').attr("href", did1);  
						//     }
						$('#nextUrl').val(dat.nextUrl);
						$("#sohbet").animate({ scrollTop: 100000000000000000000000000000000000000 }, "slow"); 
		  				})

			      		.fail(function(data){
			              // alert(data);
			             	$('<div class="sent p-2 m-0 position-relative" data-is="Sophia - '+getChatTime()+'"><p class="float-left sohbet2">Am having some issues connecting to my server, please ensure you have an active connection </p></div>').appendTo($('#sohbet'));
			         		$("#sohbet").animate({ scrollTop: 100000000000000000000000000000000000000 }, "slow"); 
			            });
			            $('#puyModal').modal('hide');
			            }		
			</script>
</body>
</html>